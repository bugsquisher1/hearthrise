// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/vitals-hub.js — THE VITALS AT THE ACTION BAR'S LEFT.
//
// FOUR BARS, NUMBERS INSIDE (Tyler 2026-12-20: "look at how great they do their entire action bar, i can see so much so
// easily"; the ring's small words round an arc read slowest of anything on the bar). Top to bottom, one line each:
//   HP        a red bar, "180/220" in it and the regen a second at its end
//   mana      a blue bar, the same
//   Level     a gold bar filling as the Level fills: "Lv 7" at its start, "6%" at its end
//   stamina   a green bar, the hunting time left of the day's, an hourglass and the gold "+" that buys a refill (stamina-buy.js)
// ONE WIDTH WHATEVER IT SAYS (QA pass 11: four-figure HP pushed the bar off a 1024 screen): hunt.css .hb-hub fixes it.
// EVERY hero has mana (ruling: 100 + 10 a level for everyone): the mana bar always shows, carrying whatever the server
// sends. Every number is the server's (CLAUDE.md §6): Level, XP, HP and mana from character-sections.js heroVitalsOf,
// the ONE reader the Character tab shares, stamina from staminaOf, regen from the hunt section. Built once, patched in
// place. The food the hero eats is the bar's Food socket's (consume-sockets.js); the foodOf readers stay here, shared.
// ════════════════════════════════════════════════════════════════════════
import { CONSUMABLES } from '../../data/consumables.js';
import { heroVitalsOf } from '../../session/character-sections.js';
import { huntOf, staminaOf } from '../../session/hunt-sections.js';
import { text, attr, style } from '../../render/paint.js';
import { whole, hoursMinutes } from '../../render/format.js';
import { glyphSvg } from '../launcher.js';
import { staminaPlusHtml } from './stamina-buy.js';
import { t } from '../../render/player-text.js';
import { vitalsNow } from '../hud-predict.js';
import { dec } from '../../data/lang.js';

const ok = (v) => Number.isFinite(v);
const share = (cur, max) => (ok(cur) && ok(max) && max > 0 ? Math.max(0, Math.min(1, cur / max)) : 0);

/* One bar: its fill under the words (a width from the server's share), the words on top. */
const vit = (k, inner, extra) => '<div class="hb-vit is-' + k + '"' + (extra || '') + '><i class="hb-vit-fill" aria-hidden="true"></i>' + inner + '</div>';

/** The hub's skeleton (built once, inside the bar). */
export function hubHtml(glyphs) {
  return '<div class="hb-hub">'
    + vit('hp', '<span class="hb-read is-hp"><span class="hb-read-k">' + t('hud.hp_k') + '</span><b class="hb-read-v" data-v="hp"></b><small class="hb-read-r" data-r="hp" title="' + t('hud.hp_rate') + '"></small></span>', ' title="' + t('hud.hp') + '"')
    + vit('mana', '<span class="hb-read is-mana"><span class="hb-read-k">' + t('hud.mana_k') + '</span><b class="hb-read-v" data-v="mana"></b><small class="hb-read-r" data-r="mana" title="' + t('hud.mana_rate') + '"></small></span>', ' title="' + t('hud.mana') + '"')
    + vit('xp', '<span class="hb-level"><small class="hb-lv-k">' + t('hud.lv') + '</small> <b class="hb-lv"></b></span><small class="hb-xp"><i class="hb-xp-k">' + t('widgets.xp') + ' </i><span class="hb-xp-v"></span></small>', ' role="group" aria-label="' + t('hud.medal') + '" data-coach-hook="level"')
    + vit('stam', '<span class="hb-stam">' + glyphSvg(glyphs, 'uiHourglass') + '<b class="hb-stam-v"></b></span>' + staminaPlusHtml(), ' title="' + t('hud.stamina') + '" data-coach-hook="stamina"')
    + '</div>';
}

/* The food the hero carries (an open hunt's hunt bag, else the bag): how many in all, and the stack with the most
   (its icon stands for them). Brannoc 10-22: the bag alone read "Food ×0" mid-hunt, Enter moves the food out of it. */
/* ONLY WHAT THE BAR NAMES (fast-forward playtest 2026-12-06: "Food ×400" over 400 Cooked Shark no slot named while the hero ate store
   Lobster): with the server's bar read, a food no working slot names is `idle`, the largest such stack, said in the title. */
export function foodOf(bag, set) {
  const named = set ? new Set(set.slots.filter((s) => !s.empty && s.enabled && s.action.type === 'consume').map((s) => s.action.id)) : null;
  let n = 0, top = null, idle = null;
  for (const l of bag || []) {
    const c = CONSUMABLES[l.id];
    if (!c || c.source !== 'own' || c.kind !== 'food') continue;
    if (named && !named.has(l.id)) { if (!idle || l.qty > idle.qty) idle = l; continue; }
    n += l.qty;
    if (!top || l.qty > top.qty) top = l;
  }
  return { n, top: top ? top.id : null, idle };
}

/** THE FOOD A START CAN DRAW (QA blind 12-11: 150 Cooked Shrimp put in Storage read "Food: 4 gp" while its bar slot read 150): in town the
    bag plus the account's Storage (1127); a hunt reads its own bag. A food the bar names counts what its slot's server count says, the
    number the slot shows and the start draws (1197: the bag plus this hero's SHARE of Storage; QA mid 12-11: four heroes in town over 292
    Cooked Shrimp read "Food ×292" beside slots of 73). Food no slot names stays the bag plus Storage, which the idle line names. */
export function foodStockOf(bag, bank, set) {
  if (!bank || !bank.length) return bag;
  const m = new Map();
  for (const l of (bag || []).concat(bank)) m.set(l.id, (m.get(l.id) || 0) + l.qty);
  for (const s of set ? set.slots : []) if (!s.empty && s.action.type === 'consume' && Number.isInteger(s.count) && m.has(s.action.id)) m.set(s.action.id, s.count);
  return [...m].map(([id, qty]) => ({ id, qty }));
}

/* The store food the bar names first (a slot on, its store partner or the row itself), as the server prices it, or null. */
export function storeFoodOf(settings) {
  if (!settings) return null;
  for (const s of settings.slots) {
    if (s.empty || s.enabled === false || s.action.type !== 'consume') continue;
    const row = settings.store.find((b) => b.kind === 'heal' && b.id === (s.action.store || s.action.id));
    if (row) return row;
  }
  return null;
}

function fill(el, f) { style(el, 'width', (Math.round(f * 1000) / 10) + '%'); }
/** Patch the hub under `el` (the bar widget) from the character's envelope. */
export function patchHub(el, ctx) {
  const cs = ctx.character;
  const h = huntOf(cs);
  const hero = h && !h.ended ? h.hero : null;
  /* heroVitalsOf: hunting, HP is the bar's over the hero's head (the live timeline), never the last
     commit's; out of a hunt, the character's own vitals with mana full (Tyler 10-19). */
  const v = vitalsNow(cs, heroVitalsOf(cs));   // the XP ring rises between saves (../hud-predict.js), display only
  const stam = staminaOf(cs);
  const level = v.level;
  const xp = v.xpPct;
  const pair = (cur, max) => (ok(cur) && ok(max) ? whole(cur) + '/' + whole(max) : '–');
  /* Per second, one decimal (huntOf: manaPerS is the server's per-minute mana_regen over 60). */
  const regen = (r) => (ok(r) && r > 0 ? '+' + (r < 0.05 ? '<' + dec(0.1) : dec(r.toFixed(1))) + '/s' : '');
  text(el.querySelector('[data-v="hp"]'), pair(v.hp, v.hpMax));
  text(el.querySelector('[data-v="mana"]'), pair(v.mana, v.manaMax));
  /* HP SAYS THE RATE A WATCHER CAN SEE (designer 2026-10-31): the hero recovers twenty times faster between fights, and
     a screen reading "+0.6/s" over HP racing back looks wrong. In a fight the blows drown the slow rate, so that one is
     the title's. Whole numbers from 5 up: it has to fit beside the medallion. */
  const rest = hero ? hero.hpRestPerS : null;
  const hpRate = el.querySelector('[data-r="hp"]');
  text(hpRate, ok(rest) && rest > 0 ? t('hud.hp_rate_rest', { rate: rest >= 5 ? Math.round(rest) : dec(rest.toFixed(1)) }) : '');
  attr(hpRate, 'title', ok(rest) && rest > 0 ? t('hud.hp_rate_fight', { rate: regen(hero.hpPerS) }) : t('hud.hp_rate'));
  text(el.querySelector('[data-r="mana"]'), hero ? regen(hero.manaPerS) : '');
  fill(el.querySelector('.hb-vit.is-hp .hb-vit-fill'), share(v.hp, v.hpMax));
  fill(el.querySelector('.hb-vit.is-mana .hb-vit-fill'), share(v.mana, v.manaMax));
  fill(el.querySelector('.hb-vit.is-xp .hb-vit-fill'), xp === null ? 0 : Math.max(0, Math.min(1, xp)));
  text(el.querySelector('.hb-lv'), level === null ? '–' : String(level));
  text(el.querySelector('.hb-xp-v'), xp === null ? '' : Math.floor(Math.max(0, Math.min(1, xp)) * 100) + '%');
  attr(el.querySelector('.hb-xp'), 'hidden', xp === null ? '' : null);
  attr(el.querySelector('.hb-vit.is-xp'), 'title', level === null ? t('hud.level') : xp === null ? t('hud.level') + ' ' + level
    : t('hud.level_to_next', { level, pct: Math.floor(Math.max(0, Math.min(1, xp)) * 100), next: level + 1 }));
  text(el.querySelector('.hb-stam-v'), hoursMinutes(stam ? stam.shownMs : null));
  /* the day's hunting time left of its cap (the server's max_ms), full when the server sends no cap */
  fill(el.querySelector('.hb-vit.is-stam .hb-vit-fill'), stam ? (ok(stam.capMs) ? share(stam.shownMs, stam.capMs) : 1) : 0);
}
