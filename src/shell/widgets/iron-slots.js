// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/iron-slots.js — THE ABILITY SLOTS OF THE NEW ACTION BAR (?ui=iron; owner 2026-12-22, version A "Refined").
//
// A slot is the ability's own picture, and its state is read at a glance:
//   the light under it   lit: automation on and nothing in the way · half-lit: it waits for its condition · out: off, locked or unable
//   over the picture     a clockwise sweep with whole seconds while it cools, a lit edge while it is cast, grey while it is off or locked
//   upper right          a padlock, a blue drop (mana), a red mark (its rune or ammunition is out), a coin (a rune bought at each use), or
//                        the creatures or heroes its condition waits for ("2+")
//   lower right          the runes carried · upper left, with the pointer on the bar: its priority
// Every reason is slot-waits.js slotWhy's, the one the classic bar and Configure Action give. The tooltip's numbers are what the hunt on
// screen would land now (src/hunt-view/cast-view.js), else the share of Max Hit the ability deals.
//
// Display only: a press opens Configure Action or sends the one slot intent the caller owns (iron-bar.js).
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/ironhud.js';
import { cooldownOf } from '../../hunt-view/cast-view.js';
import { ABILITIES, ABILITY_RULES, landsBlow, shells, partyOnly } from '../../data/abilities.js';
import { ABILITY_ART, ABILITY_DIR } from '../../data/item-art.js';
import { sheafOfStore } from '../../data/supply-basics.js';
import { huntOf } from '../../session/hunt-sections.js';
import { IK } from '../../render/iron-kit.js';
import { text, attr, cls } from '../../render/paint.js';
import { whole, gold } from '../../render/format.js';
import { t } from '../../render/player-text.js';
import { dec } from '../../data/lang.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { castOf, sharePct, floorWords } from '../cast-facts.js';
import { factsOf, actionName } from '../action-facts.js';
import { conditionTip } from '../bar-draft.js';
import { actionIconHtml, runeWords, skillName } from './bits.js';

/** How long a cast lights its slot. */
export const CAST_MS = 450;
const SWEEP_STEPS = 48;      // positions of the cooldown's hand: the sweep is redrawn only when it moves
const ART = 24;              // the slot in art pixels, drawn at two screen pixels to one

/* Reasons that lock a slot until the hero changes (a padlock), and reasons that are a supply gone (a red mark). */
const LOCKS = new Set(['unknown', 'inactive', 'weapon', 'unlock', 'rune_level', 'store_level', 'server']);
const MISSING = new Set(['runes_out', 'rune', 'ammo', 'stock', 'none_left', 'store_off']);
/* Reasons the rows above already say whole; any other reason keeps its own line in the tooltip. */
const SAID = new Set(['mana', 'unlock', 'wait_until', 'wait_allies_below', 'wait_enemies_in_aoe', 'party_only']);

const secsWord = (ms) => t('ironhud.secs', { n: dec(ms % 1000 ? (ms / 1000).toFixed(1) : ms / 1000) });
const upper = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * What a slot is doing: { k, need?, req?, skill? (the skill level `req` is), left?, share?, conflict? }. k: 'lock' | 'off' | 'cast' | 'cool' | 'miss' | 'mana' | 'wait' | 'ready'.
 * `why` is slotWhy's answer; `cool` the ms since its last cast and its cooldown, or null; `conflict` an earlier slot that always goes first. Pure.
 */
export function slotState(sl, why, cool, conflict) {
  if (sl.enabled === false) return { k: 'off' };
  if (why && LOCKS.has(why.code)) return why.cap ? { k: 'lock', req: why.cap.level, skill: why.cap.skill } : { k: 'lock', req: null };
  if (cool && cool.since >= 0 && cool.since < CAST_MS) return { k: 'cast' };
  if (cool && cool.since >= 0 && cool.since < cool.cdMs) return { k: 'cool', left: cool.cdMs - cool.since, share: 1 - cool.since / cool.cdMs };
  if (why && MISSING.has(why.code)) return { k: 'miss' };
  if (why && why.code === 'mana') return { k: 'mana' };
  if (conflict) return { k: 'wait', conflict: true };
  if (why && why.code === 'party_only') return { k: 'wait', need: '2+' };
  if (why) return { k: 'wait', need: why.need || null };
  return { k: 'ready' };
}

/** One condition as a tooltip's value: "Health is below 60%", "2+ creatures in the area". */
export function whenWords(c) {
  const what = c.metric === 'self_hp_pct' ? 'health' : c.metric === 'self_mana_pct' ? 'mana' : c.metric === 'party_hp_pct' ? 'party'
    : c.metric === 'ally_hp_pct' && (!c.subject || c.subject === 'lowest') ? 'ally' : null;
  if (what && ['lt', 'lte', 'gt', 'gte'].includes(c.op)) return t('ironhud.is_' + c.op, { what: t('ironhud.what_' + what), n: c.value });
  if (c.metric === 'allies_below' && c.op === 'gte') return t('ironhud.when_heroes', { n: c.value, pct: String(c.subject || 'under_50').replace('under_', '') });
  if (c.metric === 'enemies_in_aoe' && c.op === 'gte') return t('ironhud.when_area', { n: c.value });
  return upper(conditionTip(c));
}

/** The rows that say when a slot is used: "Use When" and, under it, the rest joined by And or Or. */
export function whenRows(sl) {
  if (!sl.conditions.length) return IK.row(t('ironhud.use_when'), t('ironhud.when_ready'));
  return sl.conditions.map((c, i) => IK.row(i ? t(sl.join === 'or' ? 'ironhud.or' : 'ironhud.and') : t('ironhud.use_when'), whenWords(c))).join('');
}

/* ── the slot's markup and its patch ── */

const cellHtml = (c) => (c.empty
  ? '<li class="hb-slot is-empty' + (c.plus ? ' is-plus' : '') + '"' + (c.slot === null ? '' : ' data-slot="' + c.slot + '"') + ' data-hs-act="slot" role="button" tabindex="' + (c.plus ? 0 : -1) + '" aria-label="' + t(c.plus ? 'ironhud.add_ability' : 'ironhud.slot_empty') + '"></li>'
  : '<li class="hb-slot" data-slot="' + c.slot + '" data-hs-act="slot" role="button" tabindex="0" draggable="true" aria-haspopup="menu"><span class="hb-slot-ico"></span>'
    + '<canvas class="hi-sweep" width="' + ART + '" height="' + ART + '" aria-hidden="true"></canvas><b class="hi-sec"></b><small class="hi-qty"></small><i class="hi-mark" aria-hidden="true"></i>'
    + '<small class="hi-need"></small><small class="hi-req"></small><small class="hi-pri"></small><i class="hi-lamp" aria-hidden="true"></i></li>');

/** Write a group's rows, the first row nearest the bar's foot. `cells` is bar-groups.js groupCells's. */
export function rowsHtml(cells, per, label) {
  let h = '';
  for (let r = cells.length / per - 1; r >= 0; r--) h += '<ol class="hb-slots"' + (r ? '' : ' aria-label="' + esc(label) + '"') + '>' + cells.slice(r * per, (r + 1) * per).map(cellHtml).join('') + '</ol>';
  return h;
}

const INKS = new WeakMap();   // document -> the sweep's two colours, read once from tokens.css
function inksOf(doc) {
  if (!INKS.has(doc)) {
    const s = doc.defaultView.getComputedStyle(doc.documentElement);
    INKS.set(doc, { shade: s.getPropertyValue('--k-bar-shade').trim(), edge: s.getPropertyValue('--k-bar-edge').trim() });
  }
  return INKS.get(doc);
}

/** The cooldown's sweep over a slot: the picture is uncovered clockwise from the top as `share` (1 to 0) runs out. */
export function drawSweep(canvas, share) {
  const at = String(Math.round(share * SWEEP_STEPS));
  if (canvas.getAttribute('data-at') === at || (at === '0' && !canvas.hasAttribute('data-at'))) return;
  attr(canvas, 'data-at', at);
  const g = canvas.getContext('2d');
  if (!g) return;
  g.clearRect(0, 0, ART, ART);
  if (at === '0') return;
  const ink = inksOf(canvas.ownerDocument), from = (1 - Number(at) / SWEEP_STEPS) * Math.PI * 2, mid = (ART - 1) / 2;
  for (let y = 1; y < ART - 1; y++) {
    for (let x = 1; x < ART - 1; x++) {
      let a = Math.atan2(x - mid, mid - y);
      if (a < 0) a += Math.PI * 2;
      const past = (a - from) * Math.hypot(x - mid, y - mid);
      if (past < 0) continue;
      g.fillStyle = past < 1.3 ? ink.edge : ink.shade;
      g.fillRect(x, y, 1, 1);
    }
  }
}

/** The time since slot `sl`'s ability was last cast and the cooldown it runs, or null when it was not. */
export function coolOf(cs, sl, casts, now) {
  const r = sl.empty || sl.action.type !== 'ability' ? null : ABILITIES[sl.action.id], at = r ? casts.at.get(sl.action.id) : undefined;
  if (!r || !Number.isFinite(at)) return null;
  const h = huntOf(cs), live = h && !h.ended ? cooldownOf(cs.live, h.hero.unit, sl.action.id) : null;
  return { since: Math.max(0, now - at), cdMs: live || r.cdMs };
}

const STATES = ['lock', 'off', 'cast', 'cool', 'miss', 'mana', 'wait', 'ready'];
const MARK_OF = Object.freeze({ lock: 'lock', miss: 'miss', mana: 'mana' });

/** Patch one filled cell. `v`: { sl, st (slotState), cast (castOf), rank }. */
export function patchCell(li, ctx, v) {
  const { sl, st, cast, rank } = v, key = sl.action.id;
  if (li.getAttribute('data-item') !== key) { attr(li, 'data-item', key); li.querySelector('.hb-slot-ico').innerHTML = actionIconHtml(ctx.glyphs, sl.action); }
  for (const k of STATES) cls(li, 'st-' + k, st.k === k);
  const rune = cast && cast.rune;
  attr(li.querySelector('.hi-mark'), 'data-mark', MARK_OF[st.k] || (rune && rune.source === 'store' && st.k !== 'off' ? 'coin' : null));
  text(li.querySelector('.hi-need'), st.conflict ? '!' : st.need || '');
  text(li.querySelector('.hi-req'), st.req ? t('ironhud.lv', { level: st.req }) : '');
  text(li.querySelector('.hi-qty'), st.k === 'lock' || !rune || rune.source === 'store' ? '' : whole(st.k === 'miss' ? 0 : rune.have));
  text(li.querySelector('.hi-pri'), String(rank));
  text(li.querySelector('.hi-sec'), st.k === 'cool' ? String(Math.ceil(st.left / 1000)) : '');
  drawSweep(li.querySelector('.hi-sweep'), st.k === 'cool' ? st.share : 0);
  attr(li, 'aria-label', actionName(sl.action) + ', ' + t('ironhud.priority') + ' ' + rank + ', ' + statusWords(st, cast));
}

/* ── the tooltip ── */

const missingName = (cast) => (cast && cast.rune && cast.rune.source !== 'own' ? runeWords(cast.row.rune, 1) : t('hud.ammo'));

/** The Status row's words. */
export function statusWords(st, cast) {
  if (st.k === 'miss') return t('ironhud.st_miss', { item: missingName(cast) });
  if (st.k === 'lock' && st.req) return t('ironhud.st_level', { skill: st.skill, level: st.req });
  if (st.conflict) return t('ironhud.st_never');
  return t('ironhud.st_' + st.k);
}
const TONE = Object.freeze({ ready: 'gain', cast: 'gold', off: 'loss', miss: 'loss', lock: 'loss' });

const spanWords = ([lo, hi]) => (lo === hi ? whole(lo) : whole(lo) + '–' + whole(hi));

/* What one cast lands: the hunt's own numbers while one runs, else the share of the hero's Max Hit or Max Health. */
function landsRow(k, live) {
  const r = k.row, lands = live && live.lands;
  const label = landsBlow(r) ? 'ironhud.damage' : shells(r) ? 'ironhud.shield' : Number.isInteger(r.healPm) || Number.isInteger(r.healHpPm) ? 'ironhud.healing' : null;
  if (!label) return '';
  if (lands) {
    const said = (x) => { const span = spanWords(x); return r.hits > 1 && landsBlow(r) ? t('ironhud.times', { span, n: r.hits }) : span; };
    return IK.row(t(label), said(lands.span)) + (lands.foe ? IK.row(t('ironhud.on_target'), said(lands.foe)) : '');
  }
  const pct = (n) => sharePct(n, k.pm), floor = floorWords(r, k.pm, 'out');
  const share = landsBlow(r) ? t('ironhud.of_hit', { pct: Math.round((pct(r.hitPm) * ABILITY_RULES.hitLowPm) / 1000) + '–' + pct(r.hitPm) })
    : Number.isInteger(r.healHpPm) && !Number.isInteger(r.healPm) ? t('ironhud.of_health', { pct: pct(r.healHpPm) }) : t('ironhud.of_hit', { pct: pct(shells(r) ? r.shieldPm : r.healPm) });
  return IK.row(t(label), floor ? share + ', ' + floor : share);
}

function runeRows(k, st, store) {
  const rune = k.rune;
  if (!rune) return '';
  const name = rune.id ? rune.name : missingName(k);
  const use = IK.row(t(st.k === 'miss' ? 'ironhud.requires' : 'ironhud.consumes'), '1 ' + name);
  if (rune.source !== 'store') return use + IK.row(t('hud.ir_carried'), whole(st.k === 'miss' ? 0 : rune.have));
  return use + IK.row(t('ironhud.shop_price'), t('ironhud.price_uses', { price: gold(rune.price), n: sheafOfStore(store.find((r) => r.id === rune.id)) }));
}

/**
 * A filled slot's tooltip. `v`: { sl, st, why, cast, rank, conflict, conflictRank, role, store, facts (factsOf's context), live (castView) }.
 */
export function slotTipHtml(v) {
  const { sl, st, why, cast: k, live } = v;
  if (!k) return IK.tip({ name: actionName(sl.action) }, IK.row(t('ironhud.status'), why ? why.text : statusWords(st, k), { tone: TONE[st.k] }));
  const f = factsOf(sl.action, v.facts), extra = f.effect.filter((x) => !f.numbers.includes(x));
  const mana = live ? live.mana : k.mana, cdMs = live ? live.cdMs : k.row.cdMs;
  const note = v.conflict ? t('ironhud.never', { action: actionName(sl.action), n: v.conflictRank }) : why && !SAID.has(why.code) ? why.text : '';
  const p = (words, c = '') => (words ? '<p' + (c ? ' class="' + c + '"' : '') + '>' + esc(words) + '</p>' : '');
  const body = p(f.type) + extra.map((x) => p(x)).join('') + '<div class="ik-tip-rule"></div>'
    + IK.row(t('ironhud.status'), statusWords(st, k), { tone: TONE[st.k] }) + p(note, 'is-note')
    + landsRow(k, live)
    + IK.row(t('ironhud.mana_cost'), mana > 0 ? whole(mana) : t('ironhud.none'))
    + IK.row(t('ironhud.cooldown'), secsWord(cdMs)) + (st.k === 'cool' ? IK.row(t('ironhud.remaining'), secsWord(Math.ceil(st.left / 1000) * 1000), { tone: 'gold' }) : '')
    + runeRows(k, st, v.store) + (k.row.ammo > 0 ? IK.row(t('ironhud.ammo_used'), whole(k.row.ammo)) : '');
  const foot = IK.row(t('ironhud.automation'), t(sl.enabled === false ? 'ironhud.off' : 'ironhud.on'), sl.enabled === false ? { tone: 'loss' } : {})
    + IK.row(t('ironhud.priority'), String(v.rank)) + (partyOnly(k.row, v.role) ? IK.row(t('ironhud.party_only'), t('ironhud.yes')) : '') + whenRows(sl);
  return IK.tip({ icon: ABILITY_ART.includes(sl.action.id) ? ABILITY_DIR + sl.action.id + '.png' : null, name: actionName(sl.action), sub: t('ironhud.ability', { skill: skillName(k.skill) }) }, body, foot);
}
