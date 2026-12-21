// ════════════════════════════════════════════════════════════════════════
// src/shell/talent-tips.js — WHAT A TALENT GIVES A HERO AT ITS OWN LEVEL, IN WORDS (club playthrough 2026-12-18).
//
// Read by the Talents window's card and the Character window's Talents tab, both late: nothing here is on the town's load. Display only.
//   tipAt(n, pick, level)      the tip with each growing number at its size there: { tip, from, ramps }
//   tipWords(n, pick, level)   the same as one line
//   effectRows(n, pick, level) an option's effects as label/value rows, one a line ('' when no number)
//   rankCounts(...)            does a rank stone's point count for this hero's weapon
// ════════════════════════════════════════════════════════════════════════
import { grantsOf, suggestedPick } from '../core/talents.js';
import { POWER_LEDGER, ramp } from '../data/power-ledger.js';
import { MOD_NUMBERS, MOD_WHOLE, NODE_INDEX, PICK_KINDS, TALENT_NODES, UNIT_FIELDS } from '../data/talents.js';
import { ABILITIES, DISCIPLINE_IDS } from '../data/abilities.js';
import { tenth } from '../session/talent-sections.js';
import { DANGER } from '../data/danger.js';
import { t } from '../render/player-text.js';
import { dec } from '../data/lang.js';
import '../data/text/late/talents.js';

/* ── A TIP AT THE HERO'S LEVEL (club playthrough 2026-12-18: "Kills carry 50% of the overkill" at Level 5, where the engine gives 1.3%) ──
   A node's tip is written at full size (Level 200). What it gives now is the engine's own grant of that one node (core/talents.js grantsOf,
   the function the totals above read), so a tip and Total gained never say two numbers. A whole rule (tiles, targets, a status's seconds)
   stands from the start and its words are left alone. */
const FULL = POWER_LEDGER.rampLevel;
const PM = /Pm$/;
/* the node alone as a build the engine counts: beside a stone it touches (itself not reached, so it grants nothing) and, for a hybrid, a
   crossroads in each country it asks for */
function loneBuild(n, pick) {
  const held = (m) => (PICK_KINDS.includes(m.kind) ? suggestedPick(m, 'party') : m.kind === 'open' ? 1 : true);
  const near = NODE_INDEX[n.after[0]], out = near && near.kind !== 'start' ? { [near.id]: held(near) } : {};
  for (const c of (n.needs && n.needs.crossroadsIn) || []) { const x = TALENT_NODES.find((m) => m.kind === 'crossroads' && m.country === c); if (x) out[x.id] = held(x); }
  return { ...out, [n.id]: pick ? pick.id : held(n) };
}
/* the node's numbers that grow with the Level, by the engine's own field: a Map of key → value (percent, seconds or points of mana) */
function grownAt(n, pick, level) {
  const out = new Map(), k = ramp(level), build = loneBuild(n, pick);
  const put = (key, unit, v) => { if (!out.has(key) || Math.abs(v) > Math.abs(out.get(key).v)) out.set(key, { unit, v }); };
  const own = [n.country, ...(n.countries || []), ...((ABILITIES[n.move] || {}).disciplines || [])].filter((d) => DISCIPLINE_IDS.includes(d));
  for (const d of new Set(own)) {
    const g = grantsOf(build, d, level);
    for (const [m, o] of Object.entries(g.mods)) for (const f of MOD_NUMBERS) {
      if (Number.isInteger(o[f]) && !MOD_WHOLE.includes(f)) put(m + '.' + f, PM.test(f) ? '%' : f === 'mana' ? '' : 's', PM.test(f) ? o[f] / 10 : f === 'mana' ? o[f] : o[f] / 1000);
    }
    g.reacts.forEach((e, i) => { if (Number.isInteger(e.pm)) put('react.' + i, '%', e.pm / 10); });
    g.healIn.forEach((e, i) => put('heal.' + i, '%', e.pm / 10));
    for (const [f, v] of Object.entries(g.unit)) if (UNIT_FIELDS[f] === 'pm') put('unit.' + f, '%', v / 10);
    /* a gain in defense is damage taken less, so its number is written with a minus */
    for (const r of [...g.ledger, ...g.when]) if (r.slice === 'build') put('step.' + r.raises + '.' + r.key, '%', (r.raises === 'defense' ? -1 : 1) * r.steps * k * DANGER.powerStep * 100);
  }
  return out;
}
/* every number of a tip: its value, its unit, and the number it starts from ("Chill 6 s (from 4 s)") */
const TIP_NUMBER = /([+−]?)(\d+(?:[.,]\d+)?)(%| s(?![\p{L}]))?(?: \(\p{L}+ (\d+(?:[.,]\d+)?)(?:%| s)\))?/gu;
const num = (s) => Number(String(s || 0).replace(',', '.'));
/* A number a player wants lower (a cooldown, a mana cost, damage taken: a defense step is written with a minus) is a gain when it falls. */
const LOWER_IS_BETTER = /(^|\.)(cdMs|cdPm|mana|manaPm)$|^step\.defense\./;
/* the tip's numbers matched to the engine's fields: each spot of the tip with its size at `level` (`now`, null when unmatched) and whether it helps
   the hero (`good`, null when unmatched); `any` false when none of them is anything yet */
function matchSpots(tip, n, pick, level) {
  const full = grownAt(n, pick, FULL), now = grownAt(n, pick, level);
  const spots = [...tip.matchAll(TIP_NUMBER)].map((m) => ({ at: m.index + m[1].length, sign: m[1], raw: m[2], v: num(m[2]), unit: (m[3] || '').trim(), base: num(m[4]), now: null, good: null }));
  let any = full.size === 0;
  for (const [key, f] of full) {
    const v = now.has(key) ? now.get(key).v : 0, size = Math.abs(f.v);
    if (tenth(v) !== 0) any = true;
    const fits = (s) => s.unit === f.unit && (!s.sign || (s.sign === '+') === (f.v > 0))
      && (key.startsWith('step.') ? Math.abs(s.v - size) <= 0.3 : s.base ? Math.abs(s.v - s.base - size) < 1e-9 || Math.abs(s.v / s.base - 1 - size / 100) < 1e-9 : Math.abs(s.v - size) < 1e-9);
    const free = spots.filter((s) => s.now === null);
    /* a number the tip says another way (a share of the move's own time, a rounded gain) is the one left of its sort, else the first percent */
    /* ...a status's or a hold's own length first where it is written "(from 4 s)", a change of anything else where it is not: "Chill 6 s (from 4 s) ·
       Cooldown +2 s" grows both by 2 s, and the chill's number is never the cooldown's */
    const own = (s) => !!s.base === /(statusMs|holdMs)$/.test(key);
    const spot = free.find((s) => fits(s) && own(s)) || free.find(fits) || spots.find(fits) || free.find((s) => s.unit === f.unit) || free.find((s) => s.unit === '%');
    if (!spot) continue;
    const exact = fits(spot);
    spot.now = exact && !spot.base ? Math.abs(v) : spot.base + (spot.v - spot.base) * Math.abs(v) / size;
    if (!exact && key.startsWith('step.')) spot.now = Math.abs(v);
    spot.good = LOWER_IS_BETTER.test(key) ? f.v < 0 : f.v > 0;
  }
  return { spots, any };
}
/* the tip's words with each growing number at its size at `level`, or null when none of them is anything yet */
function tipGrown(tip, n, pick, level) {
  const { spots, any } = matchSpots(tip, n, pick, level);
  if (!any) return null;
  let out = '', i = 0;
  for (const s of spots) {
    if (s.now === null) continue;
    const said = tenth(s.now);
    out += tip.slice(i, said === 0 ? s.at - s.sign.length : s.at) + dec(said);
    i = s.at + s.raw.length;
  }
  return out + tip.slice(i);
}
const TIPS = new Map();
/**
 * THE TIP of node `n` (with option `pick`, an option row, or null) for a hero of Level `level`: { tip, from, ramps }. `from` a Level when
 * nothing of it is felt yet (a mana point off rounds to none): the tip is then what it starts with there; else null. `ramps`: it still grows.
 */
export function tipAt(n, pick, level) {
  const tip = (pick ? pick.tip : n && n.tip) || '', L = Math.max(1, Math.floor(Number(level) || 1));
  if (!tip || L >= FULL) return { tip, from: null, ramps: false };
  const key = n.id + ':' + (pick ? pick.id : '') + ':' + L;
  let out = TIPS.get(key);
  if (out) return out;
  let at = L, words = tipGrown(tip, n, pick, at);
  while (words === null && at < FULL) words = tipGrown(tip, n, pick, ++at);
  out = Object.freeze({ tip: words === null ? tip : words, from: at > L ? at : null, ramps: words !== null && words !== tip });
  if (TIPS.size < 2048) TIPS.set(key, out);
  return out;
}

/** tipAt in words: "Mend −1 mana (from Level 51)"; a tip written as sentences takes one more ("... This starts at Level 51."). The window loads the words. */
export function tipWords(n, pick, level) {
  const x = tipAt(n, pick, level);
  return x.from ? t(/[.!?]$/.test(x.tip) ? 'talents.tip_from_says' : 'talents.tip_from', { tip: x.tip, level: x.from }) : x.tip;
}

/** A choice option's effects as label/value rows at the hero's Level ("Damage +30%", "Cooldown +2 s"), one a line (CLAUDE.md §11), or ''
    when its tip names no number; the caller then says it in words (talent-says.js). */
export function effectRows(n, pick, level) {
  const words = tipWords(n, pick, level);
  return /\d/.test(words) ? words.split(' · ').join('\n') : '';
}

/**
 * A CHOICE OPTION'S EFFECTS AS ROWS WITH THEIR SENSE (critic audit 2026-12-21 P2-6: "Cooldown +0.1 s" on the recommended pick read as noise, a penalty
 * or both): [{ text, tone, full }], one an effect at the hero's Level (effectRows' own words). `tone` 'gain' when the number helps the hero, 'cost'
 * when it is the price paid, '' for a rule with no growing number; `full` the same effect at full size (Level 200), '' when it is already that. The
 * sense is the engine's field, never the sign: a cooldown or a mana cost that falls is a gain. [] when the tip names no number. Display only.
 */
export function effectParts(n, pick, level) {
  const words = effectRows(n, pick, level);
  if (!words) return [];
  const tip = (pick ? pick.tip : n && n.tip) || '', lines = words.split('\n'), fulls = tip.split(' · ');
  const { spots } = matchSpots(tip, n, pick, FULL);
  let i = 0;
  const tones = fulls.map((part) => {
    const from = i, to = i + part.length;
    i = to + 3;
    const own = spots.filter((x) => x.at >= from && x.at < to && x.good !== null);
    return !own.length ? '' : own.some((x) => !x.good) ? 'cost' : 'gain';
  });
  const same = lines.length === fulls.length;
  return lines.map((text, k) => ({ text, tone: same ? tones[k] : '', full: same && fulls[k] !== text ? fulls[k] : '' }));
}

/** Does a rank of `move` count for a hero of `discipline` with this build (core/talents.js grantsOf: a rank on a move the hero never casts
    is an idle point still)? No discipline (no weapon in hand yet): it does. */
export function rankCounts(nodes, move, discipline, level) {
  if (!discipline || !ABILITIES[move]) return true;
  return ABILITIES[move].disciplines.includes(discipline) || grantsOf(nodes, discipline, level).borrowed.includes(move);
}
