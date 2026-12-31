// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/iron-effects.js — WHAT STANDS ON THE VIEWED HERO, BESIDE THE LEVEL (?ui=iron; owner 2026-12-23: "an optional way to turn on status
// effects on the character we're viewing", "by the action bar", "buff on the left, negative effect on the right", "hover should tell what the buff /
// negative effect is and source"). On until the player turns Status Effects off (Combat Rules, or Settings, HUD Panels); one hero's own, as the panels are.
//
//   effectCells(fx, o)    the cells of one hero, { good, bad }: each { key, id, kind, state, icon, left, share, n, x }
//                         state  'on' (at work, its time or its shield left), 'wait' (a Signature on its cooldown), 'ready' (one that can work now)
//   tellEffect(x, n)      what an effect does, in the player's words, off its own row
//   effectsHtml · patchEffects(el, ctx, hero) · effectTip(el, hit)
//   effectsRowHtml · flipEffects(cs)   its switch, a row of Combat Rules, More: the same pick as Settings'. Nothing of it stands on the bar
//                         (owner 2026-12-24, on the one beside the Level: "way too big", "it really ruins the action bar look entirely")
// A worn Signature with a cooldown keeps its place next to the Level whether it works or waits, so nothing moves as it triggers. Five a side, then a
// count. Display only: every span is the live prediction's, read at the instant on screen (src/hunt-view/effect-ledger.js).
// ════════════════════════════════════════════════════════════════════════
import { STATUSES, hurts } from '../../data/statuses.js';
import { SIGNATURES } from '../../data/signatures.js';
import { playOf, signatureRuleOf } from '../item-lore.js';
import { ABILITIES, heals } from '../../data/abilities.js';
import { MONSTERS } from '../../data/monsters.js';
import { ABILITY_ART, ABILITY_DIR, PIXEL_DIR, SIGN_DIR } from '../../data/item-art.js';
import { STATUS_FX } from '../../data/play-switches.js';
import { clockOf } from '../../hunt-view/effect-ledger.js';
import { liveHeroOf, partyOf } from '../../session/hunt-sections.js';
import { attr, cls, element, prop, rows, style, text } from '../../render/paint.js';
import { listWords, short, whole } from '../../render/format.js';
import { sourceName } from '../../render/source-names.js';
import { dec } from '../../data/lang.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { supplyTells } from '../supply-says.js';
import { IK } from '../../render/iron-kit.js';
import { t } from '../../render/player-text.js';
import { SUPPER } from '../../data/roads.js';
import { abilitySays } from '../ability-says.js';
import '../../data/text/late/ironhud.js';

export const EFFECTS_SHOWN = 5;
const FLARE_MS = 700;
const DRAWN = new WeakMap();   // the bar widget -> what its last patch read: { cells, unit, names }
const ORDER = Object.keys(STATUSES);
/* the picture of an effect whose source draws none (a creature's attack): its own, or by what it does */
const SIGN = Object.freeze({ sickness: 'sickness', chill: 'chill', burning: 'burning', smolder: 'burning', kindling_page: 'burning', white_heat: 'burning',
  poison: 'poison', limed: 'poison', venom: 'poison', dipped_arrows: 'poison', slow_rot: 'poison', sewer_fever: 'fever', choking: 'choking', stepped_up: 'stepped_up' });
export function signOf(x) {
  const r = STATUSES[x.id];
  const by = x.kind === 'shield' ? 'shield' : x.kind !== 'status' ? 'stronger' : SIGN[x.id] || (r.heals ? 'healing' : r.stuns ? 'stunned' : r.silence ? 'silenced' : r.slowPm > 0 ? 'slow'
    : r.armorPm < 0 ? 'armor_break' : r.healCutPm || r.takenPm > 0 ? 'curse' : r.dealtPm < 0 || r.parry ? 'weakened' : hurts(r) ? 'bleed' : r.takenPm < 0 ? 'shield' : 'stronger');
  return SIGN_DIR + 'fx_' + by + '.png';
}

/* bad for the hero it stands on, whether a cleanse or one named Counter takes it off (Sewer Fever); never what its own ability lays (Dug In has a cost) */
const OWN = new Set(Object.values(ABILITIES).map((a) => a.selfStatus).filter(Boolean));
const isBad = (x) => x.kind === 'status' && hurts(STATUSES[x.id]) && !OWN.has(x.id);
const nameOf = (x) => (x.kind === 'shield' ? t('ironhud.shield') : x.kind === 'status' ? STATUSES[x.id].name : SIGNATURES[x.id].name);
/* the one ability that lays a status on its own hero or a friend, where no Signature lays it too: a page opened mid-hunt missed the cast, and the
   effect would read with a shared sign and no source */
const LAYERS = new Map();
function sourceIn(x) {
  if (x.src || x.kind !== 'status') return x.src;
  if (!LAYERS.has(x.id)) {
    const of = Object.values(ABILITIES).filter((a) => a.selfStatus === x.id || (a.status === x.id && (a.target === 'self' || a.target === 'ally')));
    LAYERS.set(x.id, of.length === 1 && !Object.values(SIGNATURES).some((s) => (s.reacts || []).some((r) => r.status === x.id)) ? { k: 'ability', id: of[0].id } : null);
  }
  return LAYERS.get(x.id);
}
function iconOf(x) {
  const s = sourceIn(x);
  if (s && s.k === 'signature') return PIXEL_DIR + s.id + '.png';
  return s && s.k === 'ability' && ABILITY_ART.includes(s.id) ? ABILITY_DIR + s.id + '.png' : signOf(x);
}

/** The cells of hero `unit`. `fx`: live-engine.js effects(unit, at); `at` the server instant shown; `shield` the points it has left now, or null. */
export function effectCells(fx, { unit, at, shield = null }) {
  const good = [], bad = [];
  const list = fx ? fx.list : [], worn = fx ? fx.signatures.filter((id) => SIGNATURES[id]) : [];
  /* a working Signature's cell: 'worn' for the first, 'worn:<id>' for one beside it */
  const keyOf = (id) => (id === worn[0] ? 'worn' : 'worn:' + id);
  const mine = (x) => x.by === unit && !!x.src && x.src.k === 'signature' && worn.includes(x.src.id);
  /* one cell an effect: the newest of its spans */
  const at1 = new Map();
  for (const x of list) if (x.kind !== 'clock') at1.set(x.kind + ':' + x.id, x);
  for (const x of at1.values()) {
    const left = x.to === Infinity ? null : x.to - at;
    const n = x.kind === 'shield' ? (shield > 0 ? Math.min(shield, x.amt || shield) : x.amt) : left;
    (isBad(x) ? bad : good).push({ key: mine(x) ? keyOf(x.src.id) : x.kind + ':' + x.id, id: x.id, kind: x.kind, state: 'on', icon: iconOf(x), left, share: left === null || !(x.ms > 0) ? null : Math.max(0, Math.min(1, left / x.ms)),
      n, x, fresh: !x.again && at - x.from < FLARE_MS });
  }
  for (const id of worn) {
    if (!clockOf(SIGNATURES[id]) || good.concat(bad).some((c) => c.key === keyOf(id))) continue;
    const w = list.findLast((x) => x.kind === 'clock' && x.id === id);
    const x = { kind: 'clock', id, src: { k: 'signature', id }, by: unit };
    good.push({ key: keyOf(id), id, kind: 'clock', state: w ? 'wait' : 'ready', icon: iconOf(x), left: w ? w.to - at : null, share: null, n: w ? w.to - at : null, x, fresh: false });
  }
  const rank = (c) => (c.key === 'worn' ? -3 : c.key.startsWith('worn:') ? -2 : c.kind === 'shield' ? -1 : ORDER.indexOf(c.id));
  const sorted = (l) => l.sort((a, b) => rank(a) - rank(b));
  return { good: sorted(good), bad: sorted(bad) };
}

/** What effect `x` does, a sentence a part; `n` a shield's points left, `hero` whose abilities a Signature names (item-lore.js playOf). */
export function tellEffect(x, n, hero) {
  if (x.kind === 'shield') return t('ironhud.fx_shield', { n: whole(n) });
  if (x.kind === 'clock') return signatureRuleOf(x.id, null, hero) + '.';
  if (x.kind === 'free') return t('ironhud.fx_free');
  const laid = supplyTells(x.id);   // a crafted meal's, drink's or charge's (../supply-says.js): its own row, never a sentence of its own
  if (laid.length) return laid.map(([k, v]) => k + ' ' + v).join(', ');
  const r = STATUSES[x.id], pm = Number.isInteger(x.pw) ? x.pw : 1000, pct = (v) => dec(Math.round(Math.abs(v) * pm / 1000) / 10);
  const row = (v) => dec(Math.round(Math.abs(v)) / 10);   // a field no branch strengthens (core/hunt/status-effects.js POWERED)
  const next = (ids) => listWords(ids.map(sourceName), 3, 'or'), own = Object.values(ABILITIES).filter((a) => a.disciplines.includes('scythe'));
  if (r.castPm) {
    const of = r.castOf || Object.values(ABILITIES).filter((a) => a.rune && a.element === r.castElement).map((a) => a.id);
    if (r.castBig && hero && hero.bar) { const big = r.castBig.filter((m) => hero.bar.includes(m)); if (big.length) return t('ironhud.fx_next', { moves: next(big), n: row(r.castPm) }); }
    return t(of.every((m) => heals(ABILITIES[m])) ? 'ironhud.fx_next_heal' : 'ironhud.fx_next', { moves: next(of), n: row(r.castPm * (r.gathers && x.n > 1 ? x.n : 1)) });
  }
  /* a readied swing (core/hunt/drag.js): a ring spends the first two, the pull that is the Counter the third */
  if (r.feedsPm || r.shellsPm) return t(r.feedsPm ? 'ironhud.fx_feeds' : 'ironhud.fx_shells', { moves: next(own.filter((a) => a.target === 'ring').map((a) => a.id)), n: pct(r.feedsPm || r.shellsPm) });
  if (r.stallsMs) return t('ironhud.fx_stalls', { moves: next(own.filter((a) => a.drags && a.counter).map((a) => a.id)), n: dec(r.stallsMs / 1000) });
  if (r.drinksPm) return t('ironhud.fx_drinks', { n: pct(r.drinksPm) });
  if (r.releases || r.echoes || r.edges || r.circles) return abilitySays(Object.keys(ABILITIES).find((a) => (ABILITIES[a].selfStatus || ABILITIES[a].allyStatus) === x.id));
  if (r.thorns) return t('ironhud.fx_thorns');
  if (r.heals) return x.amt ? t('ironhud.fx_heals', { n: whole(x.amt) }) : t('ironhud.fx_heals_some');
  if (r.tick) return t('ironhud.fx_hurts');
  if (r.stuns) return t('ironhud.fx_down');
  /* every part of a row that holds several (Stepped Up, Dug In, Hask's Price, Slip Away), a sentence each */
  const says = [r.quickPm && t('ironhud.fx_quick', { n: row(r.quickPm) }),
    r.takenPm && t(r.once ? 'ironhud.fx_next_hit' : r.takenPm < 0 ? 'ironhud.fx_takes_less' : 'ironhud.fx_takes_more', { n: pct(r.takenPm) }),
    r.unseen && t('ironhud.fx_unseen'),
    r.dealtPm && t(r.dealtPm > 0 ? 'ironhud.fx_deals_more' : 'ironhud.fx_deals_less', { n: pct(r.dealtPm) }),
    r.healCutPm && t('ironhud.fx_heal_cut', { n: row(r.healCutPm.hero) }),
    r.slowPm && t('ironhud.fx_slow', { n: pct(r.slowPm) }),
    r.coversPm && t('ironhud.fx_covered', { n: pct(r.coversPm) }),
    r.armorPm && t('ironhud.fx_armor', { n: pct(r.armorPm) })].filter(Boolean).join(' ');
  /* (an Ultimate Ability's own) */
  if (says) return says;
  const big = Object.values(ABILITIES).find((a) => a.tree && (a.id === x.id || a.selfStatus === x.id || a.allyStatus === x.id || a.blazes === x.id || (a.feeds && x.id === SUPPER.status)));
  return big ? abilitySays(big.id) : '';
}

const secs = (ms) => { const s = Math.max(1, Math.ceil(ms / 1000)); return s < 60 ? t('ironhud.secs', { n: s }) : t('ironhud.fx_mins', { n: Math.ceil(s / 60) }); };
const badge = (c) => (c.n === null ? '' : c.kind === 'shield' ? short(c.n) : c.state === 'wait' && c.n < 60000 ? String(Math.max(1, Math.ceil(c.n / 1000))) : secs(c.n));

/* the source's own name: an item, an ability, a creature */
const sourceWords = (s) => (s.k === 'signature' ? SIGNATURES[s.id].name : s.k === 'monster' ? (MONSTERS[s.id] || { name: sourceName(s.id) }).name : sourceName(s.id));

/** One cell's tooltip. `names`: hero unit -> its name; `unit` the hero viewed. */
export function effectTipHtml(c, names, unit, hero) {
  const { x } = c, src = sourceIn(x), waits = c.kind === 'clock', does = tellEffect(x, c.n, hero), p = does ? '<p class="hi-fx-does">' + esc(does) + '</p>' : '';
  const sub = waits ? t('item.rarity_signature') : t(isBad(x) ? 'ironhud.fx_bad' : 'ironhud.fx_good');
  const from = waits ? '' : (src ? IK.row(t('ironhud.fx_source'), sourceWords(src)) : '') + (x.by !== unit && names.get(x.by) ? IK.row(t('ironhud.fx_from'), names.get(x.by)) : '');
  const time = c.left === null ? (waits ? IK.row(t('ironhud.status'), t('ironhud.st_ready'), { tone: 'gain' }) : '')
    : (waits ? IK.row(t('ironhud.status'), t('ironhud.st_cool'), { tone: 'gold' }) : '') + IK.row(t('ironhud.remaining'), secs(c.left), { tone: 'gold' });
  return IK.tip({ icon: c.icon, name: nameOf(x), sub }, p + from + time);
}

/* the cells past the fifth, by name */
const moreTipHtml = (list, side) => IK.tip({ name: t(side === 'bad' ? 'ironhud.fx_all_bad' : 'ironhud.fx_all_good') }, list.map((c) => IK.row(nameOf(c.x), c.n === null ? t('ironhud.st_ready') : c.kind === 'shield' ? whole(c.n) : secs(c.n))).join(''));

export const effectsHtml = () => ['good', 'bad'].map((s) => '<div class="hi-fx is-' + s + '" role="group" data-side="' + s + '" aria-label="' + t(s === 'bad' ? 'ironhud.fx_all_bad' : 'ironhud.fx_all_good') + '" hidden></div>').join('');
export const effectsRowHtml = () => '<button type="button" role="switch" aria-checked="false" class="hb-pl-row hi-fx-sw" data-hs-act="hi-fx-switch"><span class="hb-label">' + t('ironhud.fx_switch') + '</span><i aria-hidden="true"></i></button>';

const shownOn = (cs) => { const v = ((cs.record && cs.record.residue) || {})[STATUS_FX.field]; return typeof v === 'boolean' ? v : STATUS_FX.defaultOn; };
export const flipEffects = (cs) => cs.setResidue(STATUS_FX.field, !shownOn(cs));

const cellHtml = (c) => '<span class="hi-fx-c" tabindex="0" role="img" data-hs-act="hi-fx" data-x="' + esc(c.key) + '"><i class="hi-fx-i"></i><u aria-hidden="true"><i></i></u><b aria-hidden="true"></b></span>';
function patchFx(el, c) {
  const pic = el.firstChild, want = c.more ? '' : c.icon;
  if (pic.getAttribute('data-pic') !== want) { attr(pic, 'data-pic', want); pic.innerHTML = want ? '<img src="' + esc(want) + '" alt="" width="32" height="32" decoding="async">' : ''; }
  for (const k of ['on', 'wait', 'ready', 'more']) cls(el, 'is-' + k, c.state === k);
  cls(el, 'is-fresh', c.fresh === true);
  const words = c.more ? '+' + c.more : badge(c);
  text(el.lastChild, words);
  prop(el.children[1], 'hidden', c.share === null || c.share === undefined);
  if (c.share !== null && c.share !== undefined) style(el.children[1].firstChild, 'width', Math.round(c.share * 100) + '%');
  attr(el, 'aria-label', c.more ? words : nameOf(c.x) + (words ? ', ' + words : ''));
}

/** Draw the viewed hero's effects over the bar: none with the setting off, in town, or with no fight being played. */
export function patchEffects(el, ctx, hero) {
  const cs = ctx.character, picked = shownOn(cs), on = !!hero && picked, tl = cs.timeline;
  attr(el.querySelector('.hi-fx-sw'), 'aria-checked', String(picked));
  const at = on && tl ? tl.serverNowAt(cs.now()) - tl.delayMs() : null;
  const fx = at !== null && cs.live && typeof cs.live.effects === 'function' ? cs.live.effects(hero.unit, at) : null;
  const seen = fx && fx.list.some((x) => x.kind === 'shield') ? liveHeroOf(cs, hero.unit) : null;
  const cells = effectCells(fx, { unit: hero ? hero.unit : null, at, shield: seen ? seen.shield : null });
  const party = fx ? partyOf(cs) : null;
  DRAWN.set(el, { cs: ctx.character, cells, unit: hero ? hero.unit : null, names: new Map((party ? party.members : []).map((m) => [m.unit, m.name])) });
  for (const host of el.querySelectorAll('.hi-fx')) {
    const all = cells[host.getAttribute('data-side')], over = all.length - EFFECTS_SHOWN;
    const list = over > 0 ? all.slice(0, EFFECTS_SHOWN).concat(/** @type {any} */ ({ key: 'more', state: 'more', more: over, share: null })) : all;
    prop(host, 'hidden', !list.length);
    rows(host, list, { key: (c) => c.key, build: (c) => element(ctx.doc, cellHtml(c)), patch: (e, c) => patchFx(e, c) });
  }
}

/** The tooltip under the pointer, read again at each patch; the last one it said once its effect is gone. */
export function effectTip(el, hit) {
  const side = hit.closest('.hi-fx').getAttribute('data-side'), key = hit.getAttribute('data-x');
  let last = null;
  return () => {
    const d = DRAWN.get(el), all = d ? d.cells[side] : [], c = all.find((x) => x.key === key);
    if (key === 'more' && all.length > EFFECTS_SHOWN) last = moreTipHtml(all.slice(EFFECTS_SHOWN), side);
    else if (c) last = effectTipHtml(c, d.names, d.unit, playOf(d.cs));
    return last;
  };
}
