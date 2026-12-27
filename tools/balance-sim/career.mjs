// tools/balance-sim/career.mjs — A HERO'S LIFE ON THE REAL ENGINE: from a Level to a Level, hour by hour.
//
// The cells measure a hero dropped in at Level L with every combat skill at L. A career measures what a player
// actually lives: the hero starts at `startLevel` with the skills that Level's XP brought, hunts one chunk at a time
// where THE GAME ITSELF recommends (src/shell/hunt-list.js recommendedHunt, the Hunts window's default pick: never a
// party ground for a lone hero while a solo one exists), wears the best gear its Level may wear and a player can get
// (gear.mjs), and carries its Level XP and skill XP from chunk to chunk, less what each death took back
// (src/core/action-rules.js deathXpLoss, priced by the engine). The answer is hours to every Level, the skills the
// hero really has at each Level, and the ground it stood on: the ruling's §2 table measured, not modelled.
// The `policy` 'best' variant instead picks, per chunk, the ground in `grounds` whose last chunk paid the most XP.
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { DANGER, DANGER_GROUNDS } from '../../src/data/danger.js';
import { HUNT_GROUNDS } from '../../src/data/hunt-grounds.js';

/* the combat skills a career records: the runner's (src/data/skills.js COMBAT_SKILLS), never a typed list */

/**
 * job = { id, party: [style], startLevel (1), targetLevel, maxHours, chunkH (1), density (null = as built),
 *         seed (0), root (the repo, for the recommendation module) } -> the career's trace and milestones.
 * `chunkByLevel` [[fromLevel, hours], ...] (ascending) overrides chunkH by the party's lowest Level: short chunks
 * while Levels come in minutes (the first hour), so each Level's XP an hour is read on the ground it was earned on.
 * `recruits` { atLevel, levelsUnder, maxLevel } (src/data/recruits.js RECRUITS): THE COMPANY AS AN ACCOUNT GROWS ONE (one kind of hunt,
 * Tyler 2026-12-12): party[0] hunts alone until it reaches atLevel, then the rest of `party` join at its Level less levelsUnder (never above
 * maxLevel) with no skill XP, and the four hunt together from there. A seat that has not joined is in no chunk (trace arrays hold the seats
 * hunting); seat 0 is always the first hero.
 * `risk` (a stance: 'steady' in the pace plan) plays the Danger scale as the server does, as life.mjs playLife does: a hunt opens
 * DANGER.startMargin steps under the step last held on that ground (the band's openStep/floorStep on a ground never held), and the next
 * chunk on the same ground, the hunt not ended, goes on at the step it held. Without it every chunk plays the rows as written.
 */
export function runCareer(R, job) {
  const XP = R.XP;
  const rec = job.recommend;   // injected by careerRunner below (the shell module loads once per process)
  const n = job.party.length;
  const seats = job.party.map(() => ({ levelXp: XP.charXpForLevel(job.startLevel || 1), skills: {} }));
  const rc = job.recruits || null;
  let on = rc && n > 1 && (job.startLevel || 1) < rc.atLevel ? 1 : n;   // seats hunting
  const joinIfDue = () => {
    if (on === n || XP.charLevelFromXp(seats[0].levelXp) < rc.atLevel) return;
    const L = Math.max(1, Math.min(rc.maxLevel ?? Infinity, XP.charLevelFromXp(seats[0].levelXp) - (rc.levelsUnder || 0)));
    for (let i = 1; i < n; i++) seats[i] = { levelXp: XP.charXpForLevel(L), skills: {} };
    on = n;
  };
  const trace = [];
  const milestones = {};
  let hours = 0, chunk = 0;
  const lv = (s) => XP.charLevelFromXp(s.levelXp);
  const chunkOf = (L) => {
    let h = job.chunkH || 1;
    for (const [from, ch] of job.chunkByLevel || []) if (L >= from) h = ch;
    return h;
  };
  const hunting = () => seats.slice(0, on);
  const floorStepOf = (g) => { const r = DANGER_GROUNDS[g]; return !r ? 0 : Number.isInteger(r.openStep) ? r.openStep : Number.isInteger(r.floorStep) ? r.floorStep : 0; };
  const heldStep = {};
  let going = null;
  while (hours < job.maxHours && Math.min(...hunting().map(lv)) < job.targetLevel) {
    const levels = hunting().map(lv);
    const ground = job.ground || rec(levels), walk = HUNT_GROUNDS[ground];
    /* a party walks a ground of rooms once and goes home (life.mjs, the same three minutes) */
    const chunkH = on > 1 && walk && walk.rooms === true ? 0.05 : chunkOf(Math.min(...levels));
    /* (job.tier, the party-levelled line's harder tier, left with the tier rows: lane/retire-tier-chain 2026-11-26; a chunk plays the ground) */
    const cell = { id: job.id + ':' + chunk, ground, party: job.party.slice(0, on), startBySeat: hunting().map((s) => ({ levelXp: s.levelXp, skills: { ...s.skills } })),
      hours: chunkH, seeds: 1, seedBase: (job.seed || 0) * 100000 + chunk, segmentH: chunkH, windowMs: 600000,
      ...(Number.isInteger(job.density) ? { density: job.density } : {}), ...(job.gear ? { gear: job.gear } : {}),
      /* job.profile 'played' (played.mjs) + job.supply: the hero as players set one up, its own career's skills (startBySeat) */
      ...(job.profile ? { profile: job.profile } : {}), ...(job.supply ? { supply: job.supply } : {}),
      ...(job.risk ? { options: { risk: job.risk, danger: going === ground ? heldStep[ground]
        : Number.isInteger(heldStep[ground]) ? Math.max(0, heldStep[ground] - DANGER.startMargin) : floorStepOf(ground) } } : {}) };
    const m = R.runCell(cell);
    const h = m.party.hours;
    const before = hunting().map((s) => s.levelXp);
    m.heroes.forEach((x, i) => {
      const s = seats[i];
      s.levelXp = Math.max(XP.charXpForLevel(lv(s)), s.levelXp + x.raw.levelXp - x.raw.xpLostLevel);
      for (const k of Object.keys({ ...x.raw.skillXp, ...x.raw.xpLostSkill })) {
        s.skills[k] = Math.max(0, (s.skills[k] || 0) + (x.raw.skillXp[k] || 0) - (x.raw.xpLostSkill[k] || 0));
      }
    });
    /* a Level crossed inside the chunk is dated by linear interpolation of the chunk's XP */
    hunting().forEach((s, i) => {
      for (let L = XP.charLevelFromXp(before[i]) + 1; L <= lv(s); L++) {
        const need = XP.charXpForLevel(L);
        const f = s.levelXp > before[i] ? (need - before[i]) / (s.levelXp - before[i]) : 1;
        const key = i + ':' + L;
        if (milestones[key] === undefined) milestones[key] = Math.round((hours + f * h) * 100) / 100;
      }
    });
    hours += h;
    if (job.risk && Array.isArray(m.party.danger) && m.party.danger.length) heldStep[ground] = m.party.danger[m.party.danger.length - 1][3];
    going = Number.isInteger(heldStep[ground]) && !m.heroes.some((x) => x.ended && Object.keys(x.ended).length) ? ground : null;
    trace.push({ chunk, hours: Math.round(hours * 100) / 100, ground, levels, deaths: m.heroes.map((x) => x.deaths),
      xpPerH: m.heroes.map((x) => x.levelXpPerH), profitPerH: m.heroes.map((x) => x.profitPerH), netPerH: m.heroes.map((x) => x.netWithRaresPerH),
      coinPerH: m.heroes.map((x) => x.coinPerH), storePerH: m.heroes.map((x) => x.storePerH), minHp: m.heroes.map((x) => x.encMinHpPct.p10),
      skills: hunting().map((s) => Object.fromEntries(R.COMBAT_SKILLS.map((k) => [k, XP.skillLevelFromXp(k, s.skills[k] || 0)]))),
      /* the Levels the chunk ended on, beside the skills it ended on (skill-lines.mjs reads the pair) */
      levelsAfter: hunting().map(lv) });
    chunk++;
    if (rc) joinIfDue();
  }
  return { id: job.id, kind: 'career', party: job.party, ...(Number.isInteger(job.density) ? { density: job.density } : {}), startLevel: job.startLevel || 1, targetLevel: job.targetLevel, hours: Math.round(hours * 100) / 100,
    reached: seats.map(lv), milestones, trace };
}
