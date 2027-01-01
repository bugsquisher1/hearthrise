// ════════════════════════════════════════════════════════════════════════
// src/render/format.js — HOW THE HUNT SCREEN WRITES A NUMBER (parity AW-13).
//
// PURE. Every panel formats through these, so "1.2k" means the same thing on
// the party panel, the analyzer and the combat log. A value the server did not
// send (null, undefined, NaN) is written as a dash, never as 0: a missing
// number must not read as a real one.
// ════════════════════════════════════════════════════════════════════════

import { say, dec, joinWords, LANG, locale, whenLocale } from '../data/lang.js';

export const DASH = '–';
/** THE DOT BETWEEN A LINE'S PARTS, as markup between two spans: never at a line's start or end (v0.2.130, v0.2.131 gates).
    Its text is glued to the part before it and drawn 0 px; the eye's dot is hunt.css .hh-sep's fill on the one space a break
    drops. A reader and a copy get "Level 22 · uncommon". `cls` names it for a patch; `hidden` starts it off. */
export const sepHtml = (cls = '', hidden = false) => '<span class="hh-sep' + (cls ? ' ' + cls : '') + '"' + (hidden ? ' hidden' : '')
  + '><span class="hh-sep-t">\u00a0\u00b7</span> </span>';
/** The same dot as a part for goto.js patchParts; withSeps puts one between each two parts. */
export const SEP_PART = Object.freeze({ sep: true });
export const withSeps = (parts) => parts.flatMap((p, i) => (i ? [SEP_PART, p] : [p]));
const ok = (v) => typeof v === 'number' && Number.isFinite(v);
/** THE ONE MINUS (QA pass 15: "-572 gp" beside "−679 gp"): every negative number and every signed line the player reads takes the true
    minus, the sign the talents, the item lines and the cards already write; Intl's hyphen never reaches a screen. */
export const MINUS = '\u2212';

/** A formatter made once for the language the page reads in NOW. This file can run before the word tables stand (the bundle's order), while the
    readers still answer in English: made at load, a Portuguese page wrote "1,500 gp", one and a half (found on v0.3.30). */
export function inLang(make) {
  let at = '', f = null;
  return () => { const now = LANG(); if (now !== at) { at = now; f = make(); } return f; };
}

/* ONE formatter (perf lane 2026-10-29): toLocaleString('en-US') builds a new Intl.NumberFormat every call, 1.5% of a
   4x-CPU hunt's main thread from the party panel and the bar's display tick; the same rule, made once. */
const NUM = inLang(() => new Intl.NumberFormat(locale()));

/** 1,234,567 */
export function whole(v) {
  if (!ok(v)) return DASH;
  const n = Math.round(v);
  return n < 0 ? MINUS + NUM().format(-n) : NUM().format(n || 0);   // (a -0 reads 0)
}

/* "1.09M", as each language writes it ("1,09 mi", "1,09 mln") */
const MILLIONS = inLang(() => new Intl.NumberFormat(locale(), { notation: 'compact', maximumFractionDigits: 2 }));
/** 94,203 whole, from a million "1.09M": a row with no room for seven digits, whose tooltip has them all. */
export const millions = (v) => (ok(v) && v >= 1e6 ? unbroken(MILLIONS().format(v)) : whole(v));

/** 950 / 1.2k / 34.5k / 1.2kk (the Tibia-style million mark players read on hunts). */
export function short(v) {
  if (!ok(v)) return DASH;
  const a = Math.abs(v), sign = v < 0 ? MINUS : '';
  if (a < 1000) return sign + Math.round(a);
  if (a < 1e6) return sign + trim(a / 1e3) + 'k';
  return sign + trim(a / 1e6) + 'kk';
}
const trim = (x) => (x >= 100 ? String(Math.round(x)) : dec(x.toFixed(1).replace(/\.0$/, '')));

/** A phrase that stands alone capitalized, carried on after a comma: "Hunting in Mill Cellar" → "Level 10, hunting in Mill Cellar".
    Only for phrases that open on a plain word (a doing line), never on a name. */
export const lowerFirst = (s) => (s ? s.charAt(0).toLowerCase() + s.slice(1) : s);

/** "A, B and C", or "A, B, C and 4 more" past `max`; `conj` 'or' for "A, B or C". The one way player text joins a list
    (copy 11-06: never "; "). */
export function listWords(names, max = 3, conj = 'and') {
  const a = Array.from(new Set(names));
  if (a.length > 1 && a.length > max) return say(conj === 'or' ? '{list} or {n} more' : '{list} and {n} more', { list: a.slice(0, max).join(', '), n: a.length - max });
  return joinWords(a, conj);
}

/** A heading's last two words held together by a no-break space, so a wrapped title of three words or more never leaves one
    word alone on its last line ("Your hero fights on its / own", 1440x900 2026-11-14). Shorter titles are as given. */
export function keepLastWords(s) {
  const t = String(s == null ? '' : s);
  return t.trim().split(/ +/).length >= 3 ? t.replace(/ +(\S+)\s*$/, ' $1') : t;
}

/** 1,234 gp */
export function gold(v) { return ok(v) ? whole(v) + ' gp' : DASH; }

/** hh:mm:ss from ms (00:33:36). */
export function clock(ms) {
  if (!ok(ms) || ms < 0) return DASH;
  const s = Math.floor(ms / 1000);
  const p = (n) => String(n).padStart(2, '0');
  return p(Math.floor(s / 3600)) + ':' + p(Math.floor(s / 60) % 60) + ':' + p(s % 60);
}

/** "4h", "1h 30m", "45m" from ms (stamina, what a refill restores, how much is left). */
export function hoursWords(ms) {
  if (!ok(ms) || ms < 0) return DASH;
  const m = Math.floor(ms / 60000);
  const h = Math.floor(m / 60), r = m % 60;
  return h && r ? say('{h}h {m}m', { h, m: r }) : h ? say('{h}h', { h }) : say('{m}m', { m: r });
}

/* The player's own clock and language, made once (the HUD's display tick reads them several times a second). */
const AT_TIME = inLang(() => new Intl.DateTimeFormat(whenLocale(), { hour: 'numeric', minute: '2-digit' }));
const AT_DAY = inLang(() => new Intl.DateTimeFormat(whenLocale(), { weekday: 'short' }));
const AT_DAY_LONG = inLang(() => new Intl.DateTimeFormat(whenLocale(), { weekday: 'long' }));
const AT_DATE = inLang(() => new Intl.DateTimeFormat(whenLocale(), { month: 'short', day: 'numeric' }));
const AT_DAY_FULL = inLang(() => new Intl.DateTimeFormat(whenLocale(), { month: 'long', day: 'numeric', year: 'numeric' }));
const DAY_MS = 86400000;
const dayKey = (ms) => { const d = new Date(ms); return d.getFullYear() * 400 + d.getMonth() * 32 + d.getDate(); };

/**
 * A server instant in the player's own clock (display only): "11:00 PM" on the day of `nowMs`, "Fri 6:00 AM" within the
 * week around it ("Friday 6:00 AM" when `long`), else "Nov 20 6:00 AM". A dash for an instant that isn't one.
 */
export function localWhen(atMs, nowMs, long = false) {
  if (!ok(atMs)) return DASH;
  const time = AT_TIME().format(atMs);
  if (ok(nowMs) && dayKey(atMs) === dayKey(nowMs)) return time;
  if (ok(nowMs) && Math.abs(atMs - nowMs) < 6 * DAY_MS) return (long ? AT_DAY_LONG : AT_DAY)().format(atMs) + ' ' + time;
  return AT_DATE().format(atMs) + ' ' + time;
}

/** A server instant's day in the player's own clock: "December 20, 2026". */
export const localDay = (atMs) => (ok(atMs) ? AT_DAY_FULL().format(atMs) : DASH);

/** 0..1 → "62%". */
export function pct(f) { return ok(f) ? Math.round(Math.max(0, Math.min(1, f)) * 100) + '%' : DASH; }

/** A drop chance, 0..1, to two significant figures: "12%", "2.1%", "0.35%"; "under 0.01%" below that (Tyler 2026-10-24). */
export function chance(f) {
  if (!ok(f) || f < 0) return DASH;
  const p = Math.min(1, f) * 100;
  if (p === 0) return '0%';
  return p < 0.01 ? say('under 0.01%') : dec(Number(p.toPrecision(2))) + '%';
}

/* where a language puts a space between a number and its unit ("9 h 42 min"), one that never breaks */
const unbroken = (s) => s.replace(/(\d) (?=[^\d\s])/g, '$1\u00a0');
/** A length of time as the new HUD writes it: 9h 42m, 42m. */
export const shortTime = (ms) => unbroken(hoursWords(ms));
/** ...of hours hunted: 0h before the first minute. */
export const hoursTime = (ms) => (ms < 60000 ? unbroken(say('{h}h', { h: 0 })) : shortTime(ms));
/** "8s", "1.5s" from seconds, by the same rule. */
export const secondsWords = (s) => unbroken(say('{s}s', { s: dec(s) }));
/** ...a running one's: 48s before its first minute, '' with none. */
export const lengthWords = (ms) => (!ok(ms) ? '' : ms < 60000 ? secondsWords(Math.max(0, Math.floor(ms / 1000))) : shortTime(ms));
/** ...a short one that keeps its seconds: 48s, 1m 32s. */
export const fightWords = (ms) => { const s = ok(ms) ? Math.round(ms / 1000) : 0; return s < 60 || !(s % 60) ? lengthWords(ok(ms) ? s * 1000 : ms) : shortTime(s * 1000) + ' ' + secondsWords(s % 60); };

/** WHAT IS STILL TO COME, AS A LENGTH (owner, 2026-12-22: "Resets in 4h 12m", never a clock time): "2d 5h" from a day on, else shortTime's
    "4h 12m", rounded up to the minute and at least one, so it never says 0m of something still waited for. A dash for a time that has passed. */
export function timeLeft(ms) {
  if (!ok(ms) || ms < 0) return DASH;
  const m = Math.max(1, Math.ceil(ms / 60000)), d = Math.floor(m / 1440), h = Math.floor(m / 60) % 24;
  return !d ? shortTime(m * 60000) : unbroken(h ? say('{d}d {h}h', { d, h }) : say('{d}d', { d }));
}
/** How long until the server's day turns over (00:00 UTC), when every daily limit resets, from the server's clock (this device's before that is read). */
export function dayLeft(nowMs) {
  const now = ok(nowMs) ? nowMs : Date.now();
  return timeLeft((Math.floor(now / DAY_MS) + 1) * DAY_MS - now);
}

/** A value that stands on its own beside its label: its first letter is a capital. */
export const capital = (s) => s.charAt(0).toUpperCase() + s.slice(1);
