// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/boss-bar.js — A BOSS'S BAR (Tyler 2026-11-05: "phases"): a called room's boss (src/data/boss-calls.js), a keyed
// hall's (src/data/boss-halls.js; the Krell's Hold design: "Krell's health with lines drawn at 50 and 25, the phase words under it, and one
// more line for the next flare"), and a ground's boss with the same two lines (Captain Hask, src/data/grounds/muster_barrows;
// src/core/hunt/boss-phases.js).
//
// His name, his HP at the instant the world shows (the timeline's, as his sprite's own bar reads it), and a mark on each of his two lines.
// Past a line it says what that line brought. Under it, while one stands, a NAMED ADD's name and his HP or his enrage (piece 6), and, for a
// boss whose row hastens a spell under his enrage line (phases.hasten, piece 7), that spell's COUNTDOWN: the wait the browser's live
// prediction holds (live-engine.js spellWait), moved back to the instant shown. Display only: nothing reads it, and each envelope and
// each server commit replace the prediction it comes from. Quiet when no boss is being fought, so the widget takes no room. Built once,
// patched in place.
// WHICH BOSS: in a room, the room's boss for the whole fight (the room is the fight). On a ground, a boss with lines who stands hurt at
// the instant shown: the party is on him. Before the first blow, and once a reset heals him, the bar steps aside.
// ════════════════════════════════════════════════════════════════════════
import { BOSS_CALL_WORDS, isGuarded } from '../../data/boss-calls.js';
import { BOSS_HALL_WORDS, roomOfHunt, isNamedAdd } from '../../data/boss-halls.js';
import { MONSTERS } from '../../data/monsters.js';
import { spellRow } from '../../data/monster-spells.js';
import { huntOf } from '../../session/hunt-sections.js';
import { text, cls, style, prop } from '../../render/paint.js';

/** The skeleton (built once). */
export function renderBossBar() {
  return '<section class="hs-boss" role="group" aria-label="The boss"><div class="hs-boss-head"><b class="hs-boss-name"></b><span class="hs-boss-series"></span><span class="hs-boss-state"></span></div>'
    + '<div class="hs-boss-track" role="img"><i class="hs-boss-fill"></i><i class="hs-boss-mark is-adds"></i><i class="hs-boss-mark is-enrage"></i></div>'
    + '<div class="hs-boss-add" hidden><b class="hs-boss-add-name"></b><span class="hs-boss-add-state"></span></div>'
    + '<div class="hs-boss-flare" hidden><span class="hs-boss-flare-words"></span><div class="hs-boss-flare-track" role="img"><i class="hs-boss-flare-fill"></i></div></div></section>';
}

/* Unit `u`'s HP in permille at the instant shown, from the timeline's book, else the pose's row `x`; null before either has it. */
function pmOf(cs, u, x) {
  const played = cs.timeline && typeof cs.timeline.hpAt === 'function' ? cs.timeline.hpAt(u, cs.now()) : null;
  const hp = played ? played.hp : x ? x.hp : NaN, max = played ? played.maxHp : x ? x.hpMax : 0;
  return Number.isFinite(hp) && max > 0 ? Math.max(0, Math.min(1000, Math.round((hp * 1000) / max))) : null;
}

/* EVERY UNIT THE INSTANT SHOWN HOLDS, [unit, kind, pose row | undefined]: the timeline's own (the canvas draws these), then the pose's. Before
   the first save of a hunt, and for anything spawned since the last, the pose lists nothing while the canvas already plays the fight (QA pass
   11 B: "100%" for 28 to 48 s of a one minute fight). */
function shownUnits(cs, h) {
  const tl = cs.timeline, ids = new Set(tl && typeof tl.units === 'function' ? tl.units() : []);
  for (const u of h.units.keys()) ids.add(u);
  return Array.from(ids, (u) => { const x = h.units.get(u); return [u, (x && x.kind) || (tl && typeof tl.kindOf === 'function' ? tl.kindOf(u) : null), x]; });
}

/* His HP in permille at the instant shown, or null before the world has shown him: the one standing, if an older one's corpse still lies. */
function bossPmOf(cs, h, monster) {
  let pm = null;
  for (const [u, kind, x] of shownUnits(cs, h)) if (kind === monster) { const v = pmOf(cs, u, x); if (v !== null && (pm === null || v > pm)) pm = v; }
  return pm;
}

/* A GROUND'S BOSS BEING FOUGHT: the standing boss with lines (monsters.js `phases`) the instant shown has hurt, the lowest if two. */
function groundBossOf(cs, h) {
  let best = null;
  for (const [u, kind, x] of shownUnits(cs, h)) {
    const row = x && (x.side !== 'monster' || x.alive === false) ? null : MONSTERS[kind];
    if (!row || row.boss !== true || !row.phases) continue;
    const pm = pmOf(cs, u, x);
    if (pm === null || pm <= 0 || pm >= 1000) continue;
    if (!best || pm < best.pm) best = { monster: kind, name: row.name, pm };
  }
  return best;
}

/* The boss the bar follows now, { monster, name, pm }, or null: a room's boss (a called room's or a keyed hall's), else a ground's. */
function bossOf(cs, h) {
  if (!h || h.ended) return null;
  const room = roomOfHunt(h.huntId);
  if (room) return { monster: room.monster, name: room.Boss, pm: bossPmOf(cs, h, room.monster) };
  return groundBossOf(cs, h);
}

/* A NAMED ADD standing at the instant shown (the timeline's units: one the live view placed may not be in the pose yet): { name, pm, row }. */
function namedAddOf(cs, h) {
  for (const [u, kind, x] of shownUnits(cs, h)) {
    const row = kind ? MONSTERS[kind] : null;
    if (!isNamedAdd(row)) continue;
    const pm = pmOf(cs, u, x);
    if (pm !== null && pm > 0) return { name: row.name, pm, row };
  }
  return null;
}

/* THE COUNTDOWN of the boss's hasted spell at the instant shown, or null: { name, s, casting, fill (permille of its wait gone) }. */
function flareOf(cs, monster, ph, raging) {
  const h = ph && ph.hasten;
  const sp = h ? spellRow(h.spell) : null;
  const live = cs.live && typeof cs.live.spellWait === 'function' ? cs.live.spellWait(monster, h ? h.spell : '') : null;
  const shown = cs.timeline && typeof cs.timeline.serverNowAt === 'function' ? cs.timeline.serverNowAt(cs.now()) : null;
  if (!sp || !live || !Number.isFinite(shown)) return null;
  const cd = raging ? Math.floor((sp.cdMs * h.cdPm) / 1000) : sp.cdMs;
  if (live.casting !== null) return { name: sp.n, s: 0, casting: true, fill: 1000 };
  /* the prediction runs ahead of the instant shown: the wait then was longer by the gap, and a start inside the gap reads as the cast coming */
  const left = live.leftMs + Math.max(0, live.atMs - shown);
  if (left > cd) return { name: sp.n, s: 0, casting: true, fill: 1000 };
  return { name: sp.n, s: Math.ceil(left / 1000), casting: false, fill: Math.round(((cd - left) * 1000) / cd) };
}

renderBossBar.patch = function patchBossBar(el, ctx) {
  const cs = ctx.character;
  const h = huntOf(cs);
  const boss = bossOf(cs, h);
  const ph = boss ? (MONSTERS[boss.monster] || {}).phases : null;
  cls(el, 'is-quiet', !ph);
  if (!ph) return;
  const now = boss.pm === null ? 1000 : boss.pm;
  const raging = now <= ph.enragePm, wave = now <= ph.addsPm;
  text(el.querySelector('.hs-boss-name'), boss.name);
  /* A CALL OUT SERIES: which fight of how many, the server's count (hunt-sections.js huntOf `call`); nothing on any other hunt. */
  text(el.querySelector('.hs-boss-series'), h.call ? BOSS_CALL_WORDS.series.now.replace('{fight}', String(h.call.fight)).replace('{fights}', String(h.call.fights)) : '');
  text(el.querySelector('.hs-boss-state'), raging ? BOSS_CALL_WORDS.bar.enrage : wave ? BOSS_CALL_WORDS.bar[isGuarded(MONSTERS[boss.monster]) ? 'guarded' : 'adds'] : Math.ceil(now / 10) + '%');
  const box = el.querySelector('.hs-boss');
  cls(box, 'is-wave', wave && !raging);
  cls(box, 'is-raging', raging);
  style(el.querySelector('.hs-boss-fill'), 'width', (now / 10) + '%');
  style(el.querySelector('.hs-boss-mark.is-adds'), 'left', (ph.addsPm / 10) + '%');
  style(el.querySelector('.hs-boss-mark.is-enrage'), 'left', (ph.enragePm / 10) + '%');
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
  const flare = flareOf(cs, boss.monster, ph, raging);
  const flareBox = el.querySelector('.hs-boss-flare');
  prop(flareBox, 'hidden', !flare);
  if (flare) {
    text(flareBox.querySelector('.hs-boss-flare-words'), (flare.casting ? BOSS_HALL_WORDS.bar.casting : BOSS_HALL_WORDS.bar.soon).replace('{spell}', flare.name).replace('{s}', String(flare.s)));
    cls(flareBox, 'is-casting', flare.casting);
    style(flareBox.querySelector('.hs-boss-flare-fill'), 'width', (flare.fill / 10) + '%');
  }
};
