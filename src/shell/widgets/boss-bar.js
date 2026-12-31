// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/boss-bar.js — A BOSS'S BAR (Tyler 2026-11-05: "phases"): a called room's boss (src/data/boss-calls.js), a keyed
// hall's (src/data/boss-halls.js; the Krell's Hold design: "Krell's health with lines drawn at 50 and 25, the phase words under it, and one
// more line for the next flare"), and every ground's boss: one with the same two lines (Captain Hask, src/data/grounds/muster_barrows;
// src/core/hunt/boss-phases.js) and one with none (the Rat King), whose bar is his name and HP alone (playtest loop 2026-12-19: two blind
// players in a row could not tell he was the boss, or whether they were winning).
//
// His name, his HP at the instant the world shows (the timeline's, as his sprite's own bar reads it), and a mark on each of his two lines.
// Past a line it says what that line brought. Under it, while one stands, a NAMED ADD's name and his HP or his enrage (piece 6), and, for a
// boss whose row hastens a spell under his enrage line (phases.hasten, piece 7), that spell's COUNTDOWN: the wait the browser's live
// prediction holds (live-engine.js spellWait), moved back to the instant shown. Display only: nothing reads it, and each envelope and
// each server commit replace the prediction it comes from. Quiet when no boss is being fought, so the widget takes no room. Built once,
// patched in place.
// WHICH BOSS: in a room, the room's boss for the whole fight (the room is the fight). On a ground, a boss who stands hurt at
// the instant shown: the party is on him. Before the first blow, and once a reset heals him, the bar steps aside.
// HE FELL (playtest loop 7, 2026-12-20: "boss kills have no fanfare", his bar was gone the instant he died): on a ground the bar stays, empty,
// and says Defeated for FELL_MS, then with the win the server counts once it does (the entry_gates section), FELL_WIN_MS more, never past FELL_MAX_MS.
// WHAT HE DROPPED (playtest loop 13: "dead, no word of what he dropped"): with the win, the things only he drops that the hunt's loot gained since the
// fight began, the server's own count, or that he dropped none of them.
// ════════════════════════════════════════════════════════════════════════
import { BOSS_CALLS, BOSS_CALL_WORDS, isGuarded } from '../../data/boss-calls.js';
import { BOSS_HALL_WORDS, roomOfHunt, isNamedAdd } from '../../data/boss-halls.js';
import { MONSTERS } from '../../data/monsters.js';
import { spellRow } from '../../data/monster-spells.js';
import { hastenOf } from '../../data/foe-attacks.js';
import { huntOf, analyzerOf } from '../../session/hunt-sections.js';
import { itemNameFor } from './bits.js';
import { callGateOf } from '../../session/gate-sections.js';
import { piecesOf } from '../../session/piece-sections.js';
import { text, cls, style, prop } from '../../render/paint.js';
import { t } from '../../render/player-text.js';
import { ironHud } from './iron-door.js';
import { hudSheet } from './iron-hud-sheet.js';

/* The named add's line and the hasted spell's countdown, under the bar. */
const UNDER = '<div class="hs-boss-add" hidden><b class="hs-boss-add-name"></b><span class="hs-boss-add-state"></span></div>'
  + '<div class="hs-boss-flare" hidden><span class="hs-boss-flare-words"></span><div class="hs-boss-flare-track" role="img"><i class="hs-boss-flare-fill"></i></div></div>';

/** The skeleton (built once). Under ?ui=iron the target's own frame (iron-boss.js), its shared parts under the same classes, so the one patch below fills both. */
export function renderBossBar(ctx) {
  const hud = ironHud(ctx && ctx.doc);
  if (hud) { hudSheet(ctx.doc); return hud.bossHtml(UNDER); }
  return '<section class="hs-boss" role="group" aria-label="' + t('widgets.the_boss') + '"><div class="hs-boss-head"><b class="hs-boss-name"></b><span class="hs-boss-series"></span><span class="hs-boss-state"></span></div>'
    + '<div class="hs-boss-track" role="img"><i class="hs-boss-fill"></i><i class="hs-boss-mark is-adds"></i><i class="hs-boss-mark is-enrage"></i></div>' + UNDER + '</section>';
}

/* Unit `u`'s HP at the instant shown, { hp, max, pm (permille) }, from the timeline's book, else the pose's row `x`; pm null before either has it. */
function hpOf(cs, u, x) {
  const played = cs.timeline?.hpAt?.(u, cs.now());
  const hp = played ? played.hp : x ? x.hp : NaN, max = played ? played.maxHp : x ? x.hpMax : 0;
  return { hp, max, pm: Number.isFinite(hp) && max > 0 ? Math.max(0, Math.min(1000, Math.round((hp * 1000) / max))) : null };
}

/* HIS BODY IS GONE FROM THE SCREEN, THE POSE IS OLDER (Tyler 2026-12-23, Chief Coppercap dead and his bar at 11%): 3 s after a kill the timeline
   forgets the unit, while the last save's row still holds it alive and hurt for up to a flush (90 s). That row is the past. */
const clearedAway = (cs, h, u) => cs.timeline?.past?.(u, h.poseAtMs ?? 0) === true;

/* EVERY UNIT THE INSTANT SHOWN HOLDS, { kind, row, hp, max, pm, x (its pose row, or undefined) }: the timeline's own (the canvas draws these), then the pose's. Before
   the first save of a hunt, and for anything spawned since the last, the pose lists nothing while the canvas already plays the fight (QA pass
   11 B: "100%" for 28 to 48 s of a one minute fight). */
function shownUnits(cs, h) {
  const tl = cs.timeline;
  return Array.from(new Set([...(tl?.units?.() || []), ...Array.from(h.units.keys()).filter((u) => !clearedAway(cs, h, u))]), (u) => {
    const x = h.units.get(u), kind = x?.kind || tl?.kindOf?.(u);
    return { u, kind, x, row: MONSTERS[kind], ...hpOf(cs, u, x) };
  });
}

/* His HP at the instant shown, { hp, max, pm }, pm null before the world has shown him: the one standing, if an older one's corpse still lies. Killed and
   his body cleared away, 0 until the room ends. */
function bossHpOf(cs, h, monster) {
  const seen = shownUnits(cs, h).filter((e) => e.kind === monster && e.pm !== null).sort((a, b) => b.pm - a.pm)[0];
  if (seen) return { hp: seen.hp, max: seen.max, pm: seen.pm };
  const gone = Array.from(h.units).find(([u, x]) => x.kind === monster && clearedAway(cs, h, u));
  return gone ? { hp: 0, max: gone[1].hpMax || 0, pm: 0 } : { hp: NaN, max: 0, pm: null };
}

/* A GROUND'S BOSS BEING FOUGHT: the standing boss (monsters.js `boss`) the instant shown has hurt, the lowest if two. */
function groundBossOf(cs, h) {
  let best = null;
  for (const { kind, x, row, hp, max, pm } of shownUnits(cs, h)) {
    if ((x && (x.side !== 'monster' || x.alive === false)) || !row?.boss) continue;
    if (pm === null || pm <= 0 || pm >= 1000) continue;
    if (!best || pm < best.pm) best = { monster: kind, name: row.name, hp, max, pm };
  }
  return best;
}

/* The boss the bar follows now, { monster, name, hp, max, pm }, or null: a room's boss (a called room's or a keyed hall's), else a ground's. */
export function bossOf(cs, h) {
  if (!h || h.ended) return null;
  const room = roomOfHunt(h.huntId);
  if (room) return { monster: room.monster, name: room.Boss, ...bossHpOf(cs, h, room.monster) };
  return groundBossOf(cs, h);
}

/** Is a boss being fought at the instant shown (the bar is up for him)? The coach folds its card while he is (coach-rest.js). Display only. */
export const bossFought = (cs) => !!cs && !!bossOf(cs, huntOf(cs));

/* The bar's stay after a kill, in ms of the shown clock: the word alone, then with the server's win, and the most a late count is waited for. */
const FELL_MS = 8000, FELL_WIN_MS = 6000, FELL_MAX_MS = 45000;
/* character session -> { monster, name, session, wins (the server's count as the fight was shown), at (when he fell, or null), won (when the count rose) } */
const FOUGHT = new WeakMap();

/* The server's count of natural wins over `monster`, or null where it keeps none. */
function winsOver(cs, monster) {
  const call = Object.keys(BOSS_CALLS).find((id) => BOSS_CALLS[id].of === monster), g = call ? callGateOf(cs, call) : null;
  return g ? g.have : null;
}

/* The party's count of each thing ONLY `monster` drops (no lesser monster has it in its table), by item, or null where the server sends no loot. */
function ownLoot(cs, monster) {
  const a = analyzerOf(cs), view = a ? a.party || a.hero : null;
  if (!view) return null;
  const only = ((MONSTERS[monster] || {}).drops || []).map((d) => d.id).filter((id) => !Object.values(/** @type {Record<string, any>} */ (MONSTERS)).some((m) => !m.boss && (m.drops || []).some((d) => d.id === id)));
  return only.length ? Object.fromEntries(only.map((id) => [id, (view.loot.find((l) => l.item === id) || { count: 0 }).count])) : null;
}
/* The Rares the party's heroes hold, by id. */
const raresOf = (ctx) => new Set([ctx.character, ...(ctx.peers ? ctx.peers() : [])].flatMap((cs) => { const h = piecesOf(cs); return h ? [...h.pieces, ...h.sealed].map((p) => p.id) : []; }));

/* "Dropped: Grate-Iron Sliver", or that he dropped nothing of his own; '' where the server can't say, and where the fight brought a Rare: "No Rare Drop"
   stood beside "Rare for Omar" (reviewed 2026-12-31). */
function dropWords(was, now, rare) {
  if (!was || !now) return '';
  const got = Object.keys(now).filter((id) => now[id] > (was[id] || 0));
  return got.length ? t('widgets.boss_dropped', { items: got.map((id) => itemNameFor(id, now[id] - (was[id] || 0))).join(', ') }) : rare ? '' : t('widgets.boss_no_rare');
}

/* THE GROUND'S BOSS THE PARTY JUST KILLED, { monster, name, wins (the new count, or null until the server has it), drop (dropWords, with the count) }, or null. `boss`: the one being fought
   now. Dead is read from the instant shown: he lies at 0 HP. A boss who walked off or healed up is not. */
function fellOf(ctx, h, boss) {
  const cs = ctx.character;
  if (!h || h.ended || roomOfHunt(h.huntId)) { FOUGHT.delete(cs); return null; }
  const now = cs.now();
  let f = FOUGHT.get(cs);
  if (boss) { if (!f || f.at !== null || f.monster !== boss.monster || f.session !== h.sessionId) FOUGHT.set(cs, { monster: boss.monster, name: boss.name, session: h.sessionId, wins: winsOver(cs, boss.monster), loot: ownLoot(cs, boss.monster), rares: raresOf(ctx), at: null, won: null }); return null; }
  if (!f || f.session !== h.sessionId) return null;
  const wins = winsOver(cs, f.monster), rose = wins !== null && f.wins !== null && wins > f.wins;
  if (f.at === null) {
    const lies = shownUnits(cs, h).filter((e) => e.kind === f.monster);
    /* a body already cleared away leaves the server's count to say it */
    if (!rose && !lies.some((e) => e.pm === 0 || (e.x && e.x.alive === false))) { if (lies.length) FOUGHT.delete(cs); return null; }
    f.at = now;
  }
  if (rose && f.won === null) f.won = now;
  const until = f.won !== null ? Math.max(f.at + FELL_MS, f.won + FELL_WIN_MS) : f.at + (f.wins === null ? FELL_MS : FELL_MAX_MS);
  if (now >= until) { FOUGHT.delete(cs); return null; }
  return { monster: f.monster, name: f.name, wins: rose ? wins : null, drop: rose ? dropWords(f.loot, ownLoot(cs, f.monster), [...raresOf(ctx)].some((id) => !f.rares.has(id))) : '' };
}

/* A NAMED ADD standing at the instant shown (the timeline's units: one the live view placed may not be in the pose yet): { name, pm, row }. */
function namedAddOf(cs, h) {
  for (const { row, pm } of shownUnits(cs, h)) {
    if (!isNamedAdd(row)) continue;
    if (pm !== null && pm > 0) return { name: row.name, pm, row };
  }
  return null;
}

/* THE COUNTDOWN of the boss's hasted spell at the instant shown, or null (his attacks with a Counter take that spell's place): { name, s, casting, fill (permille of its wait gone) }. */
function flareOf(cs, monster, ph, raging) {
  const h = hastenOf(monster, ph);
  const sp = h ? spellRow(h.spell) : null;
  const live = cs.live?.spellWait?.(monster, h ? h.spell : '');
  const shown = cs.timeline?.serverNowAt?.(cs.now());
  if (!sp || !live || !Number.isFinite(shown)) return null;
  const cd = raging ? Math.floor((sp.cdMs * h.cdPm) / 1000) : sp.cdMs;
  if (live.casting !== null) return { name: sp.n, s: 0, casting: true, fill: 1000 };
  /* the prediction runs ahead of the instant shown: the wait then was longer by the gap, and a start inside the gap reads as the cast coming */
  const left = live.leftMs + Math.max(0, live.atMs - shown);
  if (left > cd) return { name: sp.n, s: 0, casting: true, fill: 1000 };
  return { name: sp.n, s: Math.ceil(left / 1000), casting: false, fill: Math.round(((cd - left) * 1000) / cd) };
}

/* A BOSS'S WIND-UP AS IT PLAYS (the first day rework, 2026-12-25: a new player set the interrupt and nothing on screen said the bite was coming, or
   that it was stopped): the attack's name over a bar that fills to its landing, then Interrupted. { name, casting, broken, fill } or null. */
function windupOf(cs, h, monster) {
  const u = shownUnits(cs, h).find((e) => e.kind === monster && e.pm > 0), c = u ? cs.timeline?.castOf?.(u.u, cs.now()) : null;
  const sp = c ? spellRow(c.spell) : null;
  return sp ? { name: c.broken ? t('battle.interrupted') : sp.n, s: 0, casting: true, broken: c.broken, fill: c.broken ? 1000 : c.pm, said: true } : null;
}

renderBossBar.patch = function patchBossBar(el, ctx) {
  const cs = ctx.character;
  const h = huntOf(cs);
  const boss = bossOf(cs, h);
  const ph = boss ? (MONSTERS[boss.monster] || {}).phases || null : null;
  const fell = fellOf(ctx, h, boss);
  cls(el, 'is-quiet', !boss && !fell);
  cls(el.querySelector('.hs-boss'), 'is-fell', !!fell);
  const iron = ironHud(ctx.doc);
  if (iron && (fell || boss)) iron.patchBoss(el, { ...(fell || boss), fell: !!fell }, ctx.character);
  if (fell) {
    text(el.querySelector('.hs-boss-name'), fell.name);
    text(el.querySelector('.hs-boss-series'), fell.wins !== null ? t('widgets.boss_win', { n: fell.wins }) : '');
    text(el.querySelector('.hs-boss-state'), iron ? '' : t('widgets.boss_fell'));   // the frame says it where the Level stood
    style(el.querySelector('.hs-boss-fill'), 'width', '0%');
    prop(el.querySelector('.hs-boss-add'), 'hidden', !fell.drop);
    text(el.querySelector('.hs-boss-add-name'), fell.drop);
    text(el.querySelector('.hs-boss-add-state'), '');
    for (const k of ['.hs-boss-mark.is-adds', '.hs-boss-mark.is-enrage', '.hs-boss-flare']) prop(el.querySelector(k), 'hidden', true);
    for (const k of ['is-wave', 'is-raging']) cls(el.querySelector('.hs-boss'), k, false);
  }
  if (!boss) return;
  const now = boss.pm === null ? 1000 : boss.pm;
  const raging = !!ph && now <= ph.enragePm, wave = !!ph && now <= ph.addsPm;
  text(el.querySelector('.hs-boss-name'), boss.name);
  /* A CALL OUT SERIES: which fight of how many, the server's count (hunt-sections.js huntOf `call`); nothing on any other hunt. */
  text(el.querySelector('.hs-boss-series'), h.call ? BOSS_CALL_WORDS.series.now.replace('{fight}', String(h.call.fight)).replace('{fights}', String(h.call.fights)) : '');
  text(el.querySelector('.hs-boss-state'), raging ? BOSS_CALL_WORDS.bar.enrage : wave ? BOSS_CALL_WORDS.bar[isGuarded(MONSTERS[boss.monster]) ? 'guarded' : 'adds'] : iron ? '' : Math.ceil(now / 10) + '%');   // the frame's bar has his numbers in it
  const box = el.querySelector('.hs-boss');
  cls(box, 'is-wave', wave && !raging);
  cls(box, 'is-raging', raging);
  style(el.querySelector('.hs-boss-fill'), 'width', (now / 10) + '%');
  for (const k of ['.is-adds', '.is-enrage']) prop(el.querySelector('.hs-boss-mark' + k), 'hidden', !ph);
  if (ph) {
    style(el.querySelector('.hs-boss-mark.is-adds'), 'left', (ph.addsPm / 10) + '%');
    style(el.querySelector('.hs-boss-mark.is-enrage'), 'left', (ph.enragePm / 10) + '%');
  }
  /* the named add while he stands (a hall's: a named add stands nowhere else, so a ground's wave shows none) */
  const add = wave ? namedAddOf(cs, h) : null;
  const addBox = el.querySelector('.hs-boss-add');
  prop(addBox, 'hidden', !add);
  if (add) {
    const addRaging = !!(add.row.phases && add.pm <= add.row.phases.enragePm);
    text(addBox.querySelector('.hs-boss-add-name'), add.name);
    text(addBox.querySelector('.hs-boss-add-state'), addRaging ? BOSS_HALL_WORDS.bar.namedRage : BOSS_HALL_WORDS.bar.named.replace('{pct}', String(Math.ceil(add.pm / 10))));
    cls(addBox, 'is-raging', addRaging);
  }
  /* the hasted spell's countdown */
  /** @type {{ name: any, s: number, casting: boolean, fill: number, broken?: any, said?: boolean }|null} */
  const flare = flareOf(cs, boss.monster, ph, raging) || windupOf(cs, h, boss.monster);
  const flareBox = el.querySelector('.hs-boss-flare');
  prop(flareBox, 'hidden', !flare);
  if (flare) {
    text(flareBox.querySelector('.hs-boss-flare-words'), flare.said ? flare.name : (flare.casting ? BOSS_HALL_WORDS.bar.casting : BOSS_HALL_WORDS.bar.soon).replace('{spell}', flare.name).replace('{s}', String(flare.s)));
    cls(flareBox, 'is-casting', flare.casting);
    cls(flareBox, 'is-broken', flare.broken === true);
    style(flareBox.querySelector('.hs-boss-flare-fill'), 'width', (flare.fill / 10) + '%');
  }
};
