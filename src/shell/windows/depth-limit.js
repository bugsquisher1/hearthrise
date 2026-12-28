// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/depth-limit.js — THE DEPTH LIMIT AND THE PARTY'S RECORD, UNDER THE HUNTING RISK (owner 2026-12-23: past Depth 20, "but only
// for bold"; 1929-depth-limit.sql).
//
//   limitHtml()              the row, built once: Depth Limit with its two presses, Deepest Held, Last Death, and the ground's own Danger. Hidden but on Bold
//   patchLimit(det, ctx, o)  { hunt, risk (the one lit), live (danger-sections.js playing here), follower, pending, saving } over the server's `danger` section
//   limitNow(d, live)        "Depth Limit 22 this hunt", while the hunt under way froze another one, else ''
//   pastTop(d, o)            whether the limit goes past the ground's last Depth: the Bold plate says Higher Death Risk (company-pane.js)
//   limitStep(sc, d, by)     the Depth Limit a press asks for from the one standing (or the one being saved), or null at the end of the scale
//
// Deepest Held (a pull fought there with no fall back) is the lowest among this account's heroes going, Last Death the latest of theirs: both the server's records of the ground. The limit is the
// leader's (the server refuses a follower's), and a hunt keeps the one it started with. Only the player moves it.
// ════════════════════════════════════════════════════════════════════════
import { text, prop, attr } from '../../render/paint.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { t } from '../../render/player-text.js';
import { DEPTH_LIMIT, DEPTHS, FALLEN, RISKS } from '../../data/danger.js';
import { dangerOf, recordsOf } from '../../session/danger-sections.js';
import { serverNowOf } from '../../session/hunt-sections.js';
import { hover } from './depth-bits.js';
import { dangerSays, dangerTip } from './danger-words.js';
import { partyMembershipOf } from '../../session/party-sections.js';

const step = (by, words) => '<button type="button" class="hh-seg" data-hs-act="limit" data-by="' + by + '" aria-label="' + esc(t(words)) + '" title="' + esc(t(words)) + '">' + (by < 0 ? '−' : '+') + '</button>';

export const limitHtml = () => '<div class="hw-limit" hidden><div class="hw-limit-set"><span class="hw-limit-name">' + esc(t('depth.limit')) + '</span><span class="hh-step">'
  + step(-1, 'depth.limit_less') + '<b class="hh-step-val" aria-live="polite"></b>' + step(1, 'depth.limit_more') + '</span></div>'
  + '<p data-k="best" title="' + esc(t('depth.best_depth_tip')) + '"><span>' + esc(t('depth.best_depth')) + '</span><b></b></p><p data-k="death"><span>' + esc(t('depth.last_death')) + '</span><b></b></p>'
  + '<p data-k="danger" tabindex="0"><span>' + esc(t('depth.danger')) + '</span><b></b></p></div>';   // the ground's own danger (danger-words.js)

/* the Risk that goes past the ground's top: the one with no fall back in a fight (src/core/hunt/danger.js deepestStep) */
export const deeper = (risk) => !!risk && RISKS[risk].breakOff === false;

export const limitNow = (d, live) => (d && live && deeper(live.risk) && live.limit !== d.limit ? t('depth.limit_now', { n: live.limit }) : '');

export const limitStep = (sc, d, by) => {
  const to = (sc.saving && sc.saving.limit ? sc.saving.limit : d.limit) + by;
  return to >= DEPTH_LIMIT.min && to <= DEPTH_LIMIT.max ? to : null;
};

/** The Bold plate's own word on death: a party let past the ground's last Depth meets it more often. The limit is the one the press asks for (as patchLimit). */
export const pastTop = (d, o) => !!d && !o.follower && (o.saving && o.saving.limit ? o.saving.limit : d.limit) > DEPTHS;

/* the time since, in its largest unit */
const UNITS = [{ by: 10080, words: 'crew.ago_w', from: 20160 }, { by: 1440, words: 'crew.ago_d', from: 1440 }, { by: 60, words: 'crew.ago_h', from: 60 }, { by: 1, words: 'crew.ago_m', from: 0 }];
export function ago(ms) {
  const min = Math.max(1, Math.floor(ms / 60000)), { by, words } = UNITS.find((u) => min >= u.from);
  return t(words, { n: Math.floor(min / by) });
}

const ROWS = new WeakMap();   // the danger's row -> its ground, for the tooltip
export function patchLimit(det, ctx, o) {
  const box = det.querySelector('.hw-limit');
  if (!box) return;
  const cs = ctx.character, d = dangerOf(cs), on = !!d && deeper(o.risk);
  prop(box, 'hidden', !on);
  if (!on) return;
  /* the number is the next hunt's: the one being saved while a press is out, else the server's; a hunt under way that froze another says so on the note (limitNow) */
  const row = box.querySelector('[data-k="danger"]'), says = dangerSays(o.hunt);
  prop(row, 'hidden', !says); text(row.lastElementChild, says);
  if (!ROWS.has(row)) hover(row, () => dangerTip(ROWS.get(row)));
  ROWS.set(row, o.hunt);
  const want = o.saving && o.saving.limit ? o.saving.limit : d.limit;
  text(box.querySelector('.hh-step-val'), String(want));
  prop(box.querySelector('.hw-limit-set'), 'hidden', !!o.follower);
  for (const b of box.querySelectorAll('[data-by]')) prop(b, 'disabled', o.follower || o.pending || (Number(b.getAttribute('data-by')) < 0 ? want <= DEPTH_LIMIT.min : want >= DEPTH_LIMIT.max));
  const id = (partyMembershipOf(cs) || {}).id, peers = id && typeof ctx.peers === 'function' ? ctx.peers().filter((p) => p !== cs && (partyMembershipOf(p) || {}).id === id) : [], { best, death } = recordsOf([cs, ...peers], o.hunt);
  /* a record no hunt has set yet is not shown: the line under the Risk already says where the last hunt stood */
  const said = { best: best === null ? '' : String(best), death: death ? t('depth.death_at', { n: death.depth, ago: ago(serverNowOf(cs) - death.at) }) : '' };
  for (const k of ['best', 'death']) { const p = box.querySelector('[data-k="' + k + '"]'); prop(p, 'hidden', !said[k]); text(p.querySelector('b'), said[k]); }
  /* the tooltip says both too: a low window has no line for them (hunts-iron.css) */
  attr(box.querySelector('.hw-limit-set'), 'title', [t('depth.limit_tip', { of: DEPTHS, drop: FALLEN.limitDrop }), said.best && t('depth.best_depth') + ': ' + said.best, said.death && t('depth.last_death') + ': ' + said.death].filter(Boolean).join('\n'));
}
