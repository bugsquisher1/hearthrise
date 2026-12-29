// ============================================================
// src/core/plan-code.js — THE SHARE CODE: A COMPANY PLAN AND A TALENT BUILD AS ONE STRING TO PASTE (lane/wn-sh SH, 2026-11-26;
// docs/design/redesign/20-v030-the-roads.md section 4 band 5, 17-talent-tree.md section 11, 03-opportunities.md item 4).
//
// A CODE IS A CONVENIENCE, NEVER AUTHORITY (CLAUDE.md section 1). It carries only catalogue words a player could pick by hand: a ground
// id, a Depth Limit, the two company lines and one weapon type's Talents with a Hearth. Decoding it writes nothing: it fills the pasting player's OWN plan
// editor (src/session/plan-share.js), and every change it leads to is one of that player's existing intents, each checked by the server
// against its own catalogue (hr_hero_plan_set, hr_hunt_depth_limit_set, hr_company_line_set, hr_talent_build_save). No gold, count, price, name,
// timestamp or player id is ever in a code, so a forged one can reach nobody's economy or ranking: at worst it is refused.
//
// THE FORMAT (v2: the three Roads, 2026-12-23; a v1 code held the older tree and answers code_version):  HR2-<payload, base64url>-<check, 7 base36>
//   payload  fields joined by ';', each key=value, every key at most once, in this order when made:
//              g  the plan's ground (a hunt id of OPEN_HUNTS)      d  the Depth Limit (DEPTH_LIMIT); r, a hunt's Risk in older codes, is read and dropped
//              w  "Wear upgrades" (COMPANY_LINES.wear_upgrades)     f  "If one falls" (COMPANY_LINES.if_one_falls)
//              b  the build: '<weapon type>/<road>:<steps>:<Talent>:<Talent>:<bonus ranks>/.../hearth:<attribute>.<n>,<attribute>.<n>'. A Road's
//                 parts after its steps stand while there is one ('a+b' names a choice that keeps them all)
//   check    FNV-1a (32 bit) of the payload: a typo or a cut-off paste is refused as damaged. It is no seal (anyone can recompute it);
//            what stops a tampered code is the decode's own checks against the catalogue, and then the server's
// DECODE: whitespace dropped (a code wrapped by a chat line), the length bounded, every id looked up in the catalogue (an unknown one is
//   refused, never dropped silently), and the build checked whole at PLAN_LEVEL (core/roads.js buildProblems, the twin of the server's
//   hr_talent_problem). The refusal codes are words in src/data/text/share.js.
//
// PURE ESM, dual-runtime (the edge may one day make codes from the builds it holds). No DOM, no clock, no Math.random.
// ============================================================

import { attributeOf, roadOf, STEPS } from '../data/roads.js';
import { OPEN_HUNTS } from '../data/hunts.js';
import { depthLimitOk } from '../data/danger.js';
import { COMPANY_LINES } from '../data/company-lines.js';
import { buildProblems, cleanBuild, PLAN_LEVEL } from './roads.js';

/** The code's bounds: a blast radius, not a balance number. */
export const CODE = Object.freeze({ version: 2, prefix: 'HR', maxChars: 2048 });

/** Every refusal a decode can give (each worded in src/data/text/share.js). */
export const CODE_ERRORS = Object.freeze(['code_empty', 'code_long', 'code_bad', 'code_version', 'code_damaged', 'unknown_ground',
  'unknown_limit', 'unknown_talent', 'bad_build']);

const own = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
const GROUNDS = new Set(OPEN_HUNTS.map((h) => h.id));
const KEYS = Object.freeze(['g', 'd', 'r', 'w', 'f', 'b']);
const PART = /^[a-z0-9_]{1,64}$/;
const PRINTABLE = /^[\x20-\x7e]*$/;
const SHAPE = /^HR(\d{1,3})-([A-Za-z0-9_-]+)-([0-9a-z]{7})$/;

/** FNV-1a 32 of an ASCII string, as 7 base36 digits. Pure. */
function check(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(36).padStart(7, '0');
}
const toB64url = (s) => btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
function fromB64url(s) {
  try { return atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4)); } catch (e) { return null; }
}

/** A build as the code's text: its Roads in the order they stand, then the Hearth. Pure. */
function buildText(b) {
  const picked = (id, c) => { const k = id + '.' + c; return b.both.includes(k) ? [b.picks[k], ...roadOf(id)[c].map((o) => o.id).filter((x) => x !== b.picks[k])].join('+') : b.picks[k]; };
  const roads = Object.keys(b.steps).map((id) => [id, b.steps[id], picked(id, 'c1'), picked(id, 'c2'), b.bonus[id]].filter((x) => x !== undefined).join(':'));
  const hearth = Object.entries(b.hearth).map(([id, n]) => id + '.' + n).join(',');
  return [b.weapon, ...roads, ...(hearth ? ['hearth:' + hearth] : [])].join('/');
}

/**
 * THE CODE FOR A PLAN: { ground?, limit?, lines?: { wear_upgrades?, if_one_falls? }, build? }, each part only when it is a catalogue word or a Depth Limit
 * (anything else is left out, so a code never carries what its own decode would refuse). Null when nothing is left to share.
 */
export function encodePlanCode(plan) {
  const p = plan && typeof plan === 'object' ? plan : {};
  const lines = p.lines && typeof p.lines === 'object' ? p.lines : {};
  const f = [];
  if (GROUNDS.has(p.ground)) f.push('g=' + p.ground);
  if (depthLimitOk(p.limit)) f.push('d=' + p.limit);
  if (COMPANY_LINES.wear_upgrades.includes(lines.wear_upgrades)) f.push('w=' + lines.wear_upgrades);
  if (COMPANY_LINES.if_one_falls.includes(lines.if_one_falls)) f.push('f=' + lines.if_one_falls);
  const b = p.build ? cleanBuild(p.build) : null;
  if (b && b.weapon && Object.keys(b.steps).length && !buildProblems({ ...b, favored: null }, PLAN_LEVEL).length) f.push('b=' + buildText(b));
  if (!f.length) return null;
  const payload = f.join(';');
  return CODE.prefix + CODE.version + '-' + toB64url(payload) + '-' + check(payload);
}

/* The build part, read strictly: every id the weapon type's own, every count a whole number, nothing said twice and nothing left over. */
const COUNT = /^[1-9]\d{0,3}$/;
function readBuild(text) {
  const [weapon, ...groups] = text.split('/'), b = { weapon, steps: {}, picks: {}, both: [], bonus: {}, hearth: {} };
  for (const group of groups) {
    const [id, ...parts] = group.split(':');
    if (id === 'hearth') {
      for (const item of (parts[0] || '').split(',')) {
        const [a, n] = item.split('.');
        if (!attributeOf(a)) return { error: 'unknown_talent' };
        if (!COUNT.test(n) || own(b.hearth, a) || parts.length > 1) return { error: 'code_bad' };
        b.hearth[a] = Number(n);
      }
      continue;
    }
    const r = PART.test(id) ? roadOf(id) : null;
    if (!r || r.weapon !== weapon) return { error: 'unknown_talent' };
    if (!COUNT.test(parts[0]) || Number(parts[0]) > STEPS.length || own(b.steps, id)) return { error: 'code_bad' };
    b.steps[id] = Number(parts.shift());
    for (const c of ['c1', 'c2']) {
      if (STEPS.indexOf(c) >= b.steps[id]) break;
      const took = String(parts.shift() || '').split('+');
      if ((took.length !== 1 && took.length !== r[c].length) || new Set(took).size !== took.length || !took.every((x) => r[c].some((o) => o.id === x))) return { error: 'unknown_talent' };
      b.picks[id + '.' + c] = took[0];
      if (took.length > 1) b.both.push(id + '.' + c);
    }
    if (parts.length && (parts.length > 1 || !COUNT.test(parts[0]) || b.steps[id] < STEPS.length - 1)) return { error: 'code_bad' };
    if (parts.length) b.bonus[id] = Number(parts[0]);
  }
  const build = cleanBuild(b);
  return !Object.keys(build.steps).length ? { error: 'unknown_talent' } : buildProblems(build, PLAN_LEVEL).length ? { error: 'bad_build' } : { build };
}

/**
 * READ A PASTED CODE: { ok: true, plan: { ground, limit, lines: { wear_upgrades, if_one_falls }, build } } (each part null when the code
 * has none), or { ok: false, error } with `error` one of CODE_ERRORS. Pure: it writes nothing and trusts nothing.
 */
export function decodePlanCode(input) {
  const raw = typeof input === 'string' ? input.replace(/\s+/g, '') : '';
  if (!raw) return { ok: false, error: 'code_empty' };
  if (raw.length > CODE.maxChars) return { ok: false, error: 'code_long' };
  const m = SHAPE.exec(raw);
  if (!m) return { ok: false, error: 'code_bad' };
  if (Number(m[1]) !== CODE.version) return { ok: false, error: 'code_version' };
  const payload = fromB64url(m[2]);
  if (payload === null || !PRINTABLE.test(payload)) return { ok: false, error: 'code_bad' };
  if (check(payload) !== m[3]) return { ok: false, error: 'code_damaged' };
  const plan = { ground: null, limit: null, lines: { wear_upgrades: null, if_one_falls: null }, build: null };
  const seen = new Set();
  for (const field of payload.split(';')) {
    const eq = field.indexOf('=');
    const k = eq < 0 ? field : field.slice(0, eq), v = eq < 0 ? '' : field.slice(eq + 1);
    if (!KEYS.includes(k) || seen.has(k) || !v) return { ok: false, error: 'code_bad' };
    seen.add(k);
    if (k === 'g') { if (!GROUNDS.has(v)) return { ok: false, error: 'unknown_ground' }; plan.ground = v; }
    else if (k === 'd') { const n = /^\d{2,3}$/.test(v) ? Number(v) : 0; if (!depthLimitOk(n)) return { ok: false, error: 'unknown_limit' }; plan.limit = n; }
    else if (k === 'r') continue;
    else if (k === 'w') { if (!COMPANY_LINES.wear_upgrades.includes(v)) return { ok: false, error: 'code_bad' }; plan.lines.wear_upgrades = v; }
    else if (k === 'f') { if (!COMPANY_LINES.if_one_falls.includes(v)) return { ok: false, error: 'code_bad' }; plan.lines.if_one_falls = v; }
    else {
      const b = readBuild(v);
      if (b.error) return { ok: false, error: b.error };
      plan.build = b.build;
    }
  }
  return { ok: true, plan };
}
