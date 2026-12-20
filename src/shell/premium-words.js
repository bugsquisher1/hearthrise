// ════════════════════════════════════════════════════════════════════════
// src/shell/premium-words.js — PREMIUM, SAID WHERE A PLAYER LOOKS (fit bar D7, critic 2026-12-06 #18: "the 12 h day says Premium is
// on, but no screen says so, what it gives or when it ends").
//
// The Shop's Services tab (windows/services.js) and the stamina "+" panel (widgets/stamina-buy.js) read these words. Whether a hero
// is Premium and when it ends are the server's (`premium`, hr_premium_view, through session/hunt-sections.js premiumOf); what it gives
// is read from the data that grants it, so a lever moved there moves the words: the hunting day (hunt-sessions.js STAMINA_MAX_MS),
// the town work day (work-day.js WORK_DAY), the free daily Talent reset (talent-reset.js, Tyler 2026-11-22), the full hunt analyzer
// and the Premium outfits (premium.js PREMIUM_PERKS, outfits.js). 10-premium.md section 2 is the design; F2 (the 30 days in the box
// ending) reads "Ended" with the day a free hero has, never a loss. Display only: nothing here gates, spends or stores.
// ════════════════════════════════════════════════════════════════════════
import { STAMINA_MAX_MS } from '../data/hunt-sessions.js';
import { WORK_DAY } from '../data/work-day.js';
import { PREMIUM_PERKS } from '../data/premium.js';
import { OUTFIT_ROWS } from '../data/outfits.js';
import { listWords, inLang } from '../render/format.js';
import { t } from '../render/player-text.js';
import { whenLocale } from '../data/lang.js';

const HOUR_MS = 3600000, DAY_MS = 86400000;
const hours = (ms) => Math.round(ms / HOUR_MS);
const DATE = inLang(() => new Intl.DateTimeFormat(whenLocale(), { month: 'short', day: 'numeric' }));

/** What Premium gives, one short line each, in the order a player feels them. Pure. */
export function premiumGives() {
  const out = [
    t('shop.premium_hunt_day', { on: hours(STAMINA_MAX_MS.premium), off: hours(STAMINA_MAX_MS.free) }),
    t('shop.premium_work_day', { on: Math.round((WORK_DAY.freeMin + WORK_DAY.premiumExtraMin) / 60), off: Math.round(WORK_DAY.freeMin / 60) }),
    t('shop.premium_reset'),
  ];
  if (PREMIUM_PERKS.analyzer) out.push(t('shop.premium_analyzer'));
  /* Premium dresses a hero in every `premium` row while it runs (hr_outfit_owned). The outfits are named; the Wardrobe's shop looks
     (a `shop` shelf) are counted, since the Shop's Wardrobe tab shows each one, and Crowns keep one for good (account_looks), not Premium */
  const premium = Object.values(OUTFIT_ROWS).filter((o) => o && o.premium === true);
  const looks = premium.filter((o) => !o.shop).map((o) => o.label);
  const shelf = premium.filter((o) => !!o.shop).length;
  if (PREMIUM_PERKS.outfits && looks.length) out.push(t('shop.premium_outfits', { names: listWords(looks, looks.length) }));
  if (PREMIUM_PERKS.outfits && shelf) out.push(t('shop.premium_wardrobe', { count: shelf }));
  return out;
}

/** How long an active Premium has left, in words: '' with no end, "5 h left" under a day, "23 days left" else. Pure. */
function leftWords(p, nowMs) {
  if (!p.active || p.untilMs === null) return '';
  const left = p.untilMs - (Number.isFinite(nowMs) ? nowMs : p.untilMs);
  return left < DAY_MS ? t('shop.premium_left_hours', { hours: Math.max(1, Math.ceil(left / HOUR_MS)) }) : t('shop.premium_left_days', { count: Math.floor(left / DAY_MS) });
}

/**
 * The status line for a `premiumOf` read at the server's `nowMs`: on with no end (the beta), on with the time left and the end date, ended
 * (and the free day it leaves), or off. '' with no read. Pure.
 */
export function premiumStatus(p, nowMs) {
  if (!p) return '';
  const free = hours(STAMINA_MAX_MS.free);
  if (p.active && p.untilMs === null) return t('shop.premium_on_open');
  if (p.active) return t('shop.premium_on_until', { left: leftWords(p, nowMs), when: DATE().format(p.untilMs) });
  return p.untilMs !== null ? t('shop.premium_ended', { when: DATE().format(p.untilMs), free }) : t('shop.premium_off', { free });
}

/** The stamina panel's one Premium line: on, the day it gives and the time left; off, what it would add. '' with no read. Pure. */
export function premiumStaminaLine(p, nowMs) {
  if (!p) return '';
  if (!p.active) return t('hud.stam_premium', { hours: hours(STAMINA_MAX_MS.premium - STAMINA_MAX_MS.free) });
  const left = leftWords(p, nowMs);
  return t(left ? 'hud.stam_premium_left' : 'hud.stam_premium_on', { day: hours(STAMINA_MAX_MS.premium), left });
}
