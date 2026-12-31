#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/envelope-contract.mjs — THE SERVER'S ENVELOPE IS WHAT THE CLIENT READS.
//
//   node tests/envelope-contract.mjs            the guard
//   node tests/envelope-contract.mjs --mutate   every renamed server field must be CAUGHT
//
// Two server-vs-client shape mismatches shipped in a row (the `party` section
// projected `seats` while the party panel read `members`; the `hunt` section
// projected the raw world while huntOf read `session_id` / `hero` / decoded
// units). Each reader degrades a missing field to null ("show nothing"), so a
// mismatch never throws: the screen just says "Not in a hunt." This guard is
// the class kill. On the REAL replayed chain (PGlite) it:
//   1. puts a premium two-hero party on a hunt and settles it through the
//      PLAYER DOOR (hunt-settle.js settleHunt, project: true) — the exact body
//      a client receives, timeline keys included;
//   2. hands that body to the REAL src/session/character-session.js
//      (applyEnvelope + the timeline ingest + the pose reconcile);
//   3. runs EVERY client section reader over it and requires each field the
//      widgets draw to be present (not null), per section (CONTRACT below);
//   4. greps src/** for every section key a reader reads (`read('k')`,
//      `read(cs, 'k')`, `section(cs, 'k')`) and requires each to be either in
//      CONTRACT or in PENDING (a client read the server does not project yet,
//      with its owner) — a new reader key with no contract fails here, and a
//      PENDING key the server starts projecting must move to CONTRACT.
// --mutate renames one field in each server producer (the live function body,
// rolled back; the settle response in a temp copy of the edge) and requires
// the section that reads it to go red.
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job db-replay-8, step "Envelope contract — the real projections through the client's readers"):
//  THE ENVELOPE CONTRACT (2026-10-18; two server-vs-client shape mismatches in a
//  row — party seats vs members, the raw world vs huntOf — are a CLASS): a
//  premium two-hero party settled through the player door on the replayed
//  chain, its body handed to the real CharacterSession, every client
//  section reader required to yield the fields its widget draws (hunt,
//  timeline, settings, analyzer, party, stamina, premium, account, bag,
//  gear, skills, state), and every read('k') in src/ either contracted or
//  PENDING with an owner. --mutate renames one field per server producer
//  (and the settle response's timeline keys) and each must go red.
// ════════════════════════════════════════════════════════════════════════
import { isShutKind } from '../src/session/open-jobs.js';
import { readFileSync, readdirSync, statSync, mkdtempSync, cpSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { isMain } from './_is-main.mjs';

const MUTATE = process.argv.includes('--mutate');
const FN = join('supabase', 'functions', 'hr-accrue');

/* Client reads the server does not project yet. Each must be ABSENT from the real envelope; when
   the server adds one, it moves to CONTRACT in the same commit. Lane S2 (2026-10-18) moved name,
   bag_rules, shop, hunt_presets, role and party_invites to CONTRACT. */
export const PENDING = Object.freeze({});

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const missing = (obj, keys) => keys.filter((k) => obj == null || obj[k] === null || obj[k] === undefined);

/* What each reader must yield on a premium party hunt that has settled six minutes.
   Each entry: the envelope key(s) it covers, and a check over the readers' output. */
function contract(R, cs, body, tl) {
  const out = [];
  const need = (sec, cond, msg) => { if (!cond) out.push({ sec, msg }); };
  // hunt
  const h = R.HS.huntOf(cs);
  need('hunt', !!h, 'huntOf reads no hunt (the screen says "Not in a hunt."): ' + JSON.stringify(body.hunt).slice(0, 240));
  if (h) {
    const m = missing(h, ['sessionId', 'huntId']).concat(missing(h.hero, ['unit', 'name', 'level', 'hp', 'hpMax', 'mana', 'manaMax', 'hpPerS', 'manaPerS', 'xpPct', 'regenPm']).map((k) => 'hero.' + k));
    need('hunt', !m.length, 'huntOf misses ' + m.join(', '));
    const units = Array.from(h.units.values());
    need('hunt', units.some((u) => u.side === 'hero') && units.every((u) => u.side === 'hero' || u.kind), 'the pose has no hero, or a monster with no kind: ' + JSON.stringify(units.slice(0, 4)));
    need('hunt', h.units.has(h.hero.unit), 'the viewed hero ' + h.hero.unit + ' is not a pose unit');
    need('hunt', units.every((u) => isNum(u.hp) && isNum(u.hpMax)), 'a pose unit has no hp / hp_max');
    const loot = R.IS.huntLootOf(cs);
    need('hunt', Array.isArray(loot), 'huntLootOf reads no hunt.loot');
    need('hunt', R.IS.nameOf(cs) !== null, 'nameOf has no name (hunt.hero.name)');
  }
  // the pose reconciles the timeline (character-session _play)
  const pose = body.hunt && body.hunt.pose;
  need('hunt', !!pose && Number.isSafeInteger(pose.at_ms) && Array.isArray(pose.units) && pose.units.every((u) => [u.u, u.x, u.y].every(Number.isSafeInteger)),
    'hunt.pose is not {at_ms, units[{u, x, y}]}: ' + JSON.stringify(pose).slice(0, 200));
  // the settle response's timeline
  need('hunt_track', Array.isArray(body.hunt_track) && body.hunt_track.length > 0 && tl.units().length > 0,
    'the timeline holds no steps from hunt_track: ' + JSON.stringify(body.hunt_track && body.hunt_track.slice(0, 2)));
  need('hunt_events', Array.isArray(body.hunt_events) && body.hunt_events.length > 0 && body.hunt_events.every((e) => typeof e.id === 'string' && Number.isSafeInteger(e.atMs)),
    'hunt_events is not [{id, type, atMs}]');
  /* The decision events the hunt summary reads (lane action-engine): a rule id on the events a slot decided, and
     every rule_wait as { u, t, rule, why }. */
  const evs = Array.isArray(body.hunt_events) ? body.hunt_events : [];
  need('hunt_events', evs.some((e) => ['cast', 'eat', 'drink', 'shot'].includes(e.type) && typeof e.rule === 'string' && e.rule.length > 0)
    && evs.filter((e) => e.type === 'rule_wait').every((e) => [e.u, e.t].every(Number.isInteger) && typeof e.rule === 'string' && typeof e.why === 'string'),
    'hunt_events carry no slot decision with a rule id, or a rule_wait is malformed: ' + JSON.stringify(evs.filter((e) => e.type === 'cast' || e.type === 'rule_wait').slice(0, 3)));
  need('hunt_server_now_ms', Number.isSafeInteger(body.hunt_server_now_ms) && body.hunt_server_now_ms > 0, 'hunt_server_now_ms is ' + body.hunt_server_now_ms);
  // hunt_settings
  const s = R.HS.settingsOf(cs);
  need('hunt_settings', !!s, 'settingsOf reads nothing: ' + JSON.stringify(body.hunt_settings).slice(0, 240));
  if (s) {
    /* role + discipline: the Configure window locks a spell by the server's discipline (2027-01-13-spell-roles.sql) */
    const m = missing(s, ['preset', 'role', 'discipline', 'targetMode', 'stance', 'distance', 'chase', 'supplySource', 'onEmpty', 'gatherShare']);
    need('hunt_settings', !m.length && Array.isArray(s.slots) && s.slots.length > 0 && s.presets.length > 0, 'settingsOf misses ' + m.join(', ') + (s.slots.length ? '' : ' slots') + (s.presets.length ? '' : ' presets'));
    /* The action engine (2026-10-25): every slot in the wire shape, the gathering share marked inert; density is no setting. */
    need('hunt_settings', s.slots.every((x) => x.empty || (x.action && Array.isArray(x.conditions) && (x.join === 'and' || x.join === 'or')))
      && s.slots.some((x) => !x.empty && x.action.type === 'consume') && !('density' in s) && !('density' in body.hunt_settings) && s.gatherInert === true && s.stopRules.length === 1,
      'settingsOf slots / density / gather / stop rules: ' + JSON.stringify({ density: s.density, inert: s.gatherInert, stops: s.stopRules, slots: s.slots.slice(0, 3) }).slice(0, 300));
  }
  // hunt_analyzer
  const a = R.HS.analyzerOf(cs);
  need('hunt_analyzer', !!a, 'analyzerOf reads nothing for a premium hunter: ' + JSON.stringify(body.hunt_analyzer).slice(0, 240));
  if (a) {
    const m = missing(a, ['sessionMs']).concat(missing(a.hero, ['kills', 'levelXp', 'gold', 'lootValue', 'balance']).map((k) => 'hero.' + k))
      .concat(missing(a.hero && a.hero.perHour, ['levelXp', 'trainingXp', 'goldAndLoot', 'balance']).map((k) => 'hero.per_hour.' + k));
    need('hunt_analyzer', !m.length && a.hero.kills > 0 && !!a.party, 'analyzerOf misses ' + m.join(', ') + (a.party ? '' : ' party') + ' (kills ' + (a.hero && a.hero.kills) + ')');
    need('hunt_analyzer', Object.keys(a.hero.dealtByAbility).length > 0, 'analyzer dealt.by_ability is empty');
  }
  // now (the bug report's envelope age, src/shell/report-model.js): the server's own instant
  need('now', Number.isFinite(Date.parse(String(cs.read('now')))), 'cs.read("now") is ' + JSON.stringify(cs.read('now')));
  // hunt_bests (the hunt picker's personal bests): the earlier finished solo hunt, solo only
  const hb = R.HS.huntBestsOf(cs);
  const mc = hb && hb.grounds.mill_cellar;
  need('hunt_bests', !!hb && hb.minMs === 600000 && !!mc && !!mc.solo && mc.solo.xpH === 2000 && mc.solo.balanceH === 200 && mc.party === null
    && !!hb.latest && hb.latest.hunt === 'mill_cellar' && hb.latest.xpH === 2000 && hb.latest.prev === 1000 && typeof hb.latest.session === 'string',
    'huntBestsOf yields ' + JSON.stringify(hb) + ' from ' + JSON.stringify(body.hunt_bests));
  /* (hunt_tier, the hunt picker's tier per ground, and scaled_hunts left with the tiers and the scaled hunts: 1072-retire-tier-chain.sql) */
  need('hunt_tier', !('hunt_tier' in body) && !('scaled_hunts' in body), 'the envelope still carries a retired section: ' + JSON.stringify(Object.keys(body).filter((k) => k === 'hunt_tier' || k === 'scaled_hunts')));
  // hunt_target_kind (the bar's First target per ground, 2027-04-22-target-kind.sql): the hero's own Giant Rat on its ground
  const fk = R.HS.huntTargetKindOf(cs);
  need('hunt_target_kind', !!fk && fk.picks.mill_cellar === 'rat', 'huntTargetKindOf yields ' + JSON.stringify(fk) + ' from ' + JSON.stringify(body.hunt_target_kind));
  // boss_halls (a keyed hall's door, 2027-04-25-boss-daily.sql): every OPEN hall in the data is said, with this hero's day (nothing taken),
  // whose key an open would take (nobody here holds one) and the party walking in, both with today's prize to take
  for (const hallId of Object.keys(R.BHL.OPEN_BOSS_HALLS)) {
    const bh = R.BQ.hallStateOf(cs, hallId);
    need('boss_halls', !!bh && bh.taken === false && bh.nextAtMs === null && bh.key === null && bh.seats === 2 && bh.left === 2,
      'hallStateOf(' + hallId + ') yields ' + JSON.stringify(bh) + ' from ' + JSON.stringify(body.boss_halls));
  }
  need('boss_halls', Object.keys(R.BHL.OPEN_BOSS_HALLS).length > 0, 'CONTROL: the data holds no open hall, so the boss_halls reader was never read');
  // entry_gates (2027-05-05-entry-gates.sql, Tyler 2026-11-18): the Tower's door (its switch on) and every call's natural wins, each `ok` the server's own
  // reading of this hero and every other seat (true only at the number with no seat short), each short seat named
  const tg = R.GT.towerGateOf(cs);
  need('entry_gates', !!tg && tg.need >= 2 && tg.level >= 1 && tg.ok === (tg.level >= tg.need && tg.short.length === 0) && tg.short.every((x) => !!x.name && x.level < tg.need),
    'towerGateOf yields ' + JSON.stringify(tg) + ' from ' + JSON.stringify(body.entry_gates));
  for (const id of Object.keys(R.BC.BOSS_CALLS)) {
    const cg = R.GT.callGateOf(cs, id);
    need('entry_gates', !!cg && cg.boss === R.BC.BOSS_CALLS[id].of && cg.need === R.BC.BOSS_CALLS[id].wins && cg.ok === (cg.have >= cg.need && cg.short.length === 0)
      && cg.short.every((x) => !!x.name && x.have < cg.need), 'callGateOf(' + id + ') yields ' + JSON.stringify(cg) + ' from ' + JSON.stringify(body.entry_gates));
  }
  // party (the hunt panel's and the party window's readers, one shape)
  const p = R.HS.partyOf(cs);
  need('party', !!p && p.members.length === 2, 'partyOf yields ' + (p ? p.members.length : 'no') + ' members: ' + JSON.stringify(body.party).slice(0, 240));
  if (p) {
    const m = p.members.flatMap((x) => missing(x, ['unit', 'name', 'level', 'hp', 'hpMax', 'mana', 'manaMax', 'dealt', 'healed', 'dps', 'hps', 'role']).map((k) => x.unit + '.' + k));
    need('party', !m.length && p.self !== null && p.leader !== null, 'partyOf misses ' + m.join(', ') + ' self ' + p.self + ' leader ' + p.leader);
  }
  /* 1531-own-party-stamina.sql: this account's own seat says its pool, the other player's says nothing of it */
  const mine = p && p.members.find((x) => x.unit === p.self), theirs = p && p.members.find((x) => x.unit !== p.self);
  need('party', !!mine && isNum(mine.staminaMs) && mine.staminaMs > 0 && !!theirs && theirs.staminaMs === null, 'the seats\' stamina reads ' + JSON.stringify([mine && mine.staminaMs, theirs && theirs.staminaMs]));
  /* 1532-hunt-report-numbers.sql: the hunt's own totals and the creatures it killed for the first time, from a real settle */
  const told = body.hunt && body.hunt.session && body.hunt.session.tally;
  need('hunt', !!told && isNum(told.dealt) && told.dealt > 0 && isNum(told.healed) && isNum(told.taken) && told.taken >= 0 && Array.isArray(told.first_kills) && told.first_kills.length > 0
    && told.first_kills.every((id) => !!R.M.MONSTERS[id]), 'the tally says ' + JSON.stringify(told && { dealt: told.dealt, healed: told.healed, taken: told.taken, first_kills: told.first_kills }));
  const pm = R.PS.partyMembershipOf(cs);
  /* THE PARTY'S ONE RULE (1093-party-rule.sql hr_party_leave_together_of): the leader's line, unsaid All come home (1111-party-home-together.sql,
     QA pass 8); and the invites out, none */
  need('party', !!pm && pm.seats.length === 2 && pm.me !== null && pm.leader !== null && pm.isLeader && !('tiers' in pm) && pm.leaveTogether === true && pm.fallTogether === false
    && Array.isArray(pm.invited) && pm.invited.length === 0 && pm.seats.every((s) => s.ended === null),
    'partyMembershipOf yields ' + JSON.stringify(pm && { seats: pm.seats.length, me: pm.me, leader: pm.leader, tiers: pm.tiers, leaveTogether: pm.leaveTogether, invited: pm.invited,
      ended: pm.seats.map((s) => s.ended) }));
  // party_people: the player menu's targets, one per seat of the real party, with the server's account ids (2026-10-25-social.sql)
  const pp = R.PS.partyPeopleOf(cs);
  need('party_people', Array.isArray(body.party_people) && pp.size === body.party_people.length && !!pm && pp.size === pm.seats.length
    && pm.seats.every((x) => pp.has(x.seat)) && p && p.members.every((x) => pp.has(x.seat)),
    'partyPeopleOf yields ' + JSON.stringify(Array.from(pp.entries())) + ' from ' + JSON.stringify(body.party_people).slice(0, 200)
    + ' for seats ' + JSON.stringify(pm && pm.seats.map((x) => x.seat)) + ' / members ' + JSON.stringify(p && p.members.map((x) => x.seat)));
  // stamina + premium + account
  const st = R.HS.staminaOf(cs);
  need('stamina', !!st && isNum(st.msLeft) && isNum(st.capMs), 'staminaOf yields ' + JSON.stringify(st) + ' from ' + JSON.stringify(body.stamina));
  need('premium', R.HS.isPremium(cs) === true, 'isPremium is false for a premium character: ' + JSON.stringify(body.premium));
  need('account', R.ACC.accountLimitOf((k) => cs.read(k)) === R.CFG.SESSION_CONFIG.maxConcurrentCharacters,
    'account.max_concurrent reads ' + R.ACC.accountLimitOf((k) => cs.read(k)) + ' from ' + JSON.stringify(body.account));
  /* the roster's hero-slot offer (2026-11-03-hero-slots-gold.sql): a fresh account owns two, so slot 2 is for sale */
  /* FOUR HERO SLOTS FROM THE START (Tyler 2026-11-21; src/data/shops.js HERO_SLOTS, 1036-four-starter-slots.sql): the data sells none, and
     the account section offers none, its top the data's count */
  const acct = cs.read('account') || {};
  need('account', !R.SHOP.SHOP_OFFERS.some((o) => o.table === 'character_slot') && acct.hero_slot_offer == null && acct.hero_slots_max === R.SHOP.HERO_SLOTS.count,
    'the account section reads ' + JSON.stringify(body.account) + ' (want no slot offer and a top of ' + R.SHOP.HERO_SLOTS.count + ')');
  // the alpha windows' sections the server projects
  const bag = R.IS.bagOf(cs);
  need('inventory', Array.isArray(bag), 'bagOf reads no inventory');
  need('equipment', R.IS.equipmentOf(cs) !== null, 'equipmentOf reads no equipment');
  const sk = R.IS.skillsOf(cs);
  need('skills', !!sk && Object.keys(sk).length >= 4 && !!sk.melee, 'skillsOf yields ' + JSON.stringify(sk).slice(0, 160) + ' from ' + JSON.stringify(body.skills).slice(0, 160));
  /* A SKILL'S BAR IS THE SERVER'S SECTION (lane/c-skills-from-server): every skill the ledgers draw, whole, its level the one
     `skills` states, its two marks holding its XP (the settled hunt has moved Melee off zero); the skills are the data's own (src/data/skills.js,
     the catalogue hr_skills is generated from it), never a count written here */
  const sl = R.IS.skillLevelsOf(cs);
  const slBad = sl ? Object.keys(sk || {}).filter((id) => !sl[id] || sl[id].level !== sk[id].level || sl[id].xp !== sk[id].xp
    || !(sl[id].need === 0 || sl[id].into < sl[id].need)) : ['(no section)'];
  need('skill_levels', !!sl && JSON.stringify(Object.keys(sl).sort()) === JSON.stringify(Object.keys(R.SK.SKILLS_DEF).sort()) && !slBad.length && !!sl.melee && sl.melee.xp > 0 && sl.melee.need > 0,
    'skillLevelsOf yields ' + JSON.stringify(sl && sl.melee) + ' (cells off `skills`: ' + slBad.join(',') + ') from ' + JSON.stringify(body.skill_levels).slice(0, 200));
  need('state', R.IS.goldOf(cs) !== null, 'goldOf reads no state.gold');
  const v = R.PS.vitalsOf(cs);
  need('state', !missing(v, ['hp', 'hpMax', 'mana', 'manaMax', 'staminaMs', 'staminaCapMs']).length, 'vitalsOf misses ' + missing(v, ['hp', 'hpMax', 'mana', 'manaMax', 'staminaMs', 'staminaCapMs']).join(', '));
  need('state', R.PS.assignmentOf(cs).kind === 'hunting', 'assignmentOf reads ' + JSON.stringify(R.PS.assignmentOf(cs)));
  need('bank', body.bank !== undefined && (body.bank === null || typeof body.bank === 'object'), 'bank is ' + typeof body.bank);
  need('hero_slots', Array.isArray(body.hero_slots), 'hero_slots is not an array');
  // the Inventory's capacity bar, its Advanced view's effects and the Storage window (playtest 10-18)
  need('state', R.IS.bagCapOf(cs) !== null, 'bagCapOf reads no state.bank_cap');
  need('buffs', Array.isArray(body.buffs) && Array.isArray(R.IS.buffsOf(cs)), 'buffsOf reads ' + JSON.stringify(body.buffs).slice(0, 160));
  need('bank', body.bank === null || Array.isArray(R.IS.bankOf(cs)), 'bankOf reads ' + JSON.stringify(body.bank).slice(0, 160));
  // where a town skill's inputs come from (2027-01-24-skills-from-storage.sql): the bag, then the account's Storage
  need('skill_inputs', R.IS.drawsOnStorage(cs) === true && typeof R.IS.heldOf(cs) === 'object',
    'drawsOnStorage reads ' + JSON.stringify(body.skill_inputs) + ' (want {from: ["bag", "storage"]})');
  // (the bench tax, the bench run and the learned recipes have no client reader since the bench cut, 09-crafting 4.17, lane/bench-cut-client)
  // the hero's work day (1059-company-trades.sql): the Work window's line
  const wd = R.TJ.workDayOf(cs);
  need('work_day', !!wd && isNum(wd.capMs) && wd.capMs > 0 && isNum(wd.leftMs) && wd.leftMs <= wd.capMs,
    'workDayOf yields ' + JSON.stringify(wd) + ' from ' + JSON.stringify(body.work_day).slice(0, 200));
  // combat training (2027-04-16-combat-training.sql): the yard's four quotes at the server's fee and the house dummy's ladder; a hunter has no run;
  // no longest session (1470: max_hours null, Tyler 2026-12-21)
  const tr = R.TR.trainingOf(cs);
  need('training', !!tr && tr.skills.length === 4 && tr.maxHours === null && tr.run === null && tr.quotes.length === 4
    && tr.quotes.every((q) => Number.isInteger(q.feeH) && q.feeH > 0 && Number.isInteger(q.level))
    && !!tr.dummy && tr.dummy.ladder.length === 4 && Number.isInteger(tr.dummy.nextPrice) && tr.dummy.nextPrice > 0,
    'trainingOf yields ' + JSON.stringify(tr) + ' from ' + JSON.stringify(body.training).slice(0, 200));
  // the factions (2027-04-23-faction-section.sql, the switch on inside this test): a hero with no side and no Krell kill, both sides' standing
  // at the server's 0, every piece's need, and the swap's need and cooldown the Faction tab says
  const fx = R.FX.factionOf(cs);
  need('factions', !!fx && fx.side === null && fx.canJoin === false && fx.sides.length === 2 && fx.sides.every((x) => fx.standing[x] === 0)
    && fx.pieces.length > 0 && fx.pieces.every((x) => x.needMs > 0 && fx.sides.includes(x.side) && x.held === false) && fx.swapNeedMs > 0 && fx.cooldownMs > 0,
    'factionOf yields ' + JSON.stringify(fx) + ' from ' + JSON.stringify(body.factions).slice(0, 240));
  // the Burning Tower (2027-04-28-tower-section.sql, the switch on inside this test): a hero who never climbed, checkpoint 0 (floor 1) its
  // one start, the Tower mode's own pay (no coin, no death loss), the rules the window says, and the chest's menu with every key row and
  // key family the server lists and the instant its week resets; every OTHER seat of the hero's party with the name the party section
  // shows and its best (0: nobody climbed); no field (no Tower board yet: no rank, no rivals)
  const tw = R.TWR.towerOf(cs);
  const others = body.party && Array.isArray(body.party.members) ? body.party.members.filter((m) => m.seat !== body.party.self_seat) : [];
  need('tower', !!tw && tw.checkpoints.join() === '0' && tw.record === 0 && tw.bestFloor === 0 && tw.run === null && tw.last === null && tw.rules.landingEvery > 0
    && tw.rules.floorLimitMs > 0 && tw.rules.landingLimitMs >= tw.rules.floorLimitMs && !!tw.pays && tw.pays.deathLossPm === 0 && tw.pays.coin === false
    && tw.pays.xpPm > 0 && tw.pays.xpPm < 1000 && Array.isArray(body.tower.party) && tw.field === null
    && tw.party.length === others.length && tw.party.every((p) => p.floor === 0 && others.some((m) => m.seat === p.seat && m.name === p.name))
    && !!tw.chest && tw.chest.keys.length >= 4 && tw.chest.keys.every((k) => k.basePm > 0 && k.chancePpm > 0 && k.stokes.length > 0 && k.heldAll === 0)
    && tw.chest.perCall > 0 && tw.chest.weekEnds !== null && tw.chest.families.length >= 1
    && tw.chest.families.every((x) => x.openedWeek === 0 && x.maxWeek > 0 && x.held === 0 && x.maxHeld >= x.maxWeek && !!x.name),
    'towerOf yields ' + JSON.stringify(tw && { party: tw.party, field: tw.field }) + ' ' + JSON.stringify(tw).slice(0, 300) + ' from ' + JSON.stringify(body.tower).slice(0, 300));
  // the Unmarked Catacombs (2027-05-08-catacombs.sql hr_catacomb_section, the switch on inside this test): a hero who never descended, both
  // wings the server lists with room 1 their one start and no last start, the door's Level met (this Level 25 hero), the mode's own pay, no
  // run, no last, no board place; its chest lists the Catacomb keys with their armor (a ready key every slot and weight, a key not ready none)
  const cat = R.CAT.catacombOf(cs);
  need('catacomb', !!cat && cat.wings.map((w) => w.wing).sort().join() === 'bone,flooded'
    && cat.wings.every((w) => w.best === 0 && w.record === 0 && w.checkpoints.join() === '0' && w.lastStart === null && /^unmarked_/.test(w.hunt))
    && cat.lastWing === null && cat.rules.doorEvery > 0 && cat.rules.doorLimitMs >= cat.rules.roomLimitMs && !!cat.gate && cat.gate.ok === true && cat.gate.need > 0
    && !!cat.pays && cat.pays.deathLossPm === 0 && cat.pays.coin === false && cat.run === null && cat.last === null
    && cat.party.length === others.length && cat.field.solo === null && cat.field.party === null && !!cat.chest
    && cat.chest.families.some((f) => f.family === 'catacomb') && cat.chest.families.some((f) => f.family === 'tower')
    && cat.chest.keys.filter((k) => k.gear === 'armor').length === 8
    && cat.chest.keys.filter((k) => k.gear === 'armor').every((k) => cat.wings.some((w) => w.hunt === k.ground) && k.helmetPm !== null
      && (k.ready ? k.armor.length === 6 : k.armor.length === 0)),
    'catacombOf yields ' + JSON.stringify(cat && { wings: cat.wings, gate: cat.gate, field: cat.field }) + ' from ' + JSON.stringify(body.catacomb).slice(0, 400));
  // when the hunt ends (2027-04-25-hunt-itinerary.sql): a hunter that never picked reads the default, the grace, and its running hunt's own frozen choice
  const ha = R.HA.huntAfterOf(cs);
  need('hunt_after', !!ha && ha.choice === 'job' && ha.skill === null && Number.isInteger(ha.graceS) && ha.graceS > 0
    && !!ha.now && typeof ha.now.session === 'string' && ha.now.choice === 'job' && ha.now.done === null,
    'huntAfterOf yields ' + JSON.stringify(ha) + ' from ' + JSON.stringify(body.hunt_after).slice(0, 240));
  // train after a job (1687-job-then-train.sql): a hero that never set it reads off, with no last job
  const jt = R.JT.jobThenOf(cs);
  need('job_then', !!jt && jt.train === null && jt.last === null, 'jobThenOf yields ' + JSON.stringify(jt) + ' from ' + JSON.stringify(body.job_then));
  // the Work Queue (3621-work-queue.sql): a hero with nothing lined up reads an empty queue and its size
  const jq = R.WQ.queueOf(cs);
  need('job_queue', !!jq && jq.max === 3 && jq.jobs.length === 0 && jq.skipped.length === 0, 'queueOf yields ' + JSON.stringify(jq) + ' from ' + JSON.stringify(body.job_queue));
  // each ground's Setup (2026-12-05-hunt-setup-per-ground.sql `hunt_setup`, read by company-sections.js groundSetupOf for Go as and the plan)
  const hs = body.hunt_setup;
  const hk = hs && typeof hs === 'object' ? Object.keys(hs) : [];
  need('hunt_setup', !!hs && typeof hs === 'object' && !Array.isArray(hs) && hk.every((k) => R.CO.groundSetupOf(cs, k) === hs[k] && Number.isInteger(hs[k]))
    && R.CO.groundSetupOf(cs, 'no_such_ground') === null,
    'groundSetupOf over ' + JSON.stringify(hs));
  // the watched mark (1060-watched-stamp.sql `watched`, hunt-sections.js watchedOf): the last viewed ask's numbers, named on a return
  const wm = R.HS.watchedOf(cs);
  const hw = R.HS.huntOf(cs);
  need('watched', !!wm && !!hw && wm.s === hw.sessionId && wm.h === hw.huntId && Number.isSafeInteger(wm.at) && wm.xp >= 0 && wm.lv >= 1
    && Number.isSafeInteger(wm.kills) && Number.isSafeInteger(wm.gold) && Number.isSafeInteger(wm.sp),
    'watchedOf yields ' + JSON.stringify(wm) + ' from ' + JSON.stringify(body.watched));
  // the Danger scale (1056-danger-scale.sql `danger`, danger-sections.js dangerOf): a hero that never picked a Risk, hunting a tier ground
  const dg = R.DG.dangerOf(cs);
  need('danger', !!dg && dg.risk === null && dg.playing === null && typeof dg.held === 'object',
    'dangerOf yields ' + JSON.stringify(dg) + ' from ' + JSON.stringify(body.danger));
  // what an hour of each ground pays this company (1119-ground-pay.generated.sql `gold_estimate`, gold-estimate-sections.js estimateOf, paysOf): every ground
  // it may enter, the server's numbers; the readers hand back exactly what the server sent
  const ge = body.gold_estimate, geg = ge && ge.grounds && Object.entries(ge.grounds);
  need('gold_estimate', !!geg && isNum(ge.level) && geg.length > 0 && geg.some(([, g]) => isNum(g.cost) && g.cost > 0) && geg.every(([h, g]) => { const e = R.GE.estimateOf(cs, h); return !!e && e.open === g.open && e.xp === g.xp && e.gold === g.gold && e.cost === g.cost && isNum(g.pay) && R.GE.paysOf(cs)[h] === g.pay; })
    && R.GE.estimateOf(cs, 'the_burning_tower') === null,
    'paysOf yields ' + JSON.stringify(R.GE.paysOf(cs)) + ' from ' + JSON.stringify(ge));
  // the company's plan (1051-company-start.sql): a new account's lines read the defaults (Wear upgrades on, All come home since 1111, Keep going off
  // since 1184), no plan ground, no seat
  const co = R.CO.companyPlanOf(cs);
  need('company', !!co && co.wearOn === true && co.keepOn === false && co.falls === 'all_home' && co.planHunt === null && co.joins === null && co.leadPinned === false && co.heroes >= 1,
    'companyPlanOf yields ' + JSON.stringify(co) + ' from ' + JSON.stringify(body.company));
  // what follows a Leave (1268-leave-then.sql): a hero that pressed no Join or Invite from its hunt reads the section, with no plan
  const lt = R.LT.leaveThenOf(cs);
  need('leave_then', !!lt && lt.plan === null && R.LT.ownPlanOf(cs) === null,
    'leaveThenOf yields ' + JSON.stringify(lt) + ' from ' + JSON.stringify(body.leave_then));
  // the Crowns book (1263-crowns-book.sql): the store's switch is off, so a fresh account reads it closed, with no Crowns and no looks
  const cr = R.CR.crownsOf(cs);
  need('crowns', !!cr && cr.open === false && cr.balance === 0 && cr.owned.size === 0 && cr.today === 0 && cr.store.size > 0,
    'crownsOf yields ' + JSON.stringify(cr && { open: cr.open, balance: cr.balance, owned: [...cr.owned], today: cr.today, store: cr.store.size }) + ' from ' + JSON.stringify(body.crowns));
  // the recruit press (1053-recruits.sql, Tyler RD-Q6 a): this account's one hero, past the press's Level, is offered it: three recruits in
  // the empty slots at a Level no higher than the hero's, each a job the company lacks
  const rc = R.RC.recruitsOf(cs);
  need('recruits', !!rc && rc.ready === true && Number.isInteger(rc.at) && rc.at >= 1 && Number.isInteger(rc.level) && rc.level >= rc.at && rc.slots.length === 3
    && !rc.slots.includes(rc.first) && rc.sets.length === 3 && new Set(rc.sets).size === 3,
    'recruitsOf yields ' + JSON.stringify(rc) + ' from ' + JSON.stringify(body.recruits));
  // the hero's own counters (`progress`, 1533-lifetime-hunting.sql): its finished hunts, their time and its Rares, the Character screen's lifetime rows
  const lf = R.CIF.lifetime(cs), lifeRow = (k) => { const r = (Array.isArray(body.progress) ? body.progress : []).find((x) => x.kind === 'stat' && !x.period && x.key === 'life:' + k); return r ? r.value : null; };
  need('progress', lifeRow('hunts') >= 1 && lf.hunts === lifeRow('hunts') && lifeRow('hunt_ms') > 0 && lf.huntMs === lifeRow('hunt_ms') && lf.rares === lifeRow('rares') && lf.rares > 0,
    'lifetime yields ' + JSON.stringify(lf) + ' from ' + JSON.stringify(body.progress));
  // the bag's next rung (2027-04-15-bag-expand-view.sql): the cap and bank.0 at the server's price, the Storage window's Expand
  const be = R.IS.bagExpandOf(cs);
  need('bag_expand', !!be && be.cap === 100 && be.rung === 0 && !!be.next && be.next.offer === 'bank.0' && be.next.gold === 3000 && be.next.adds === 20,
    'bagExpandOf yields ' + JSON.stringify(be) + ' from ' + JSON.stringify(body.bag_expand));
  // the Key Ring (2027-04-27-tower-chest.sql, lane/c-key-ring): not bought, its offer at the server's price (gold-ladders.js), no keys on it
  const kr = R.IS.keyRingOf(cs);
  need('key_ring', !!kr && kr.unlocked === false && !!kr.offer && kr.offer.offer === 'key_ring.0' && Number.isInteger(kr.offer.gold) && kr.offer.gold > 0
    && Array.isArray(kr.keys) && kr.keys.length === 0, 'keyRingOf yields ' + JSON.stringify(kr) + ' from ' + JSON.stringify(body.key_ring));
  /* Temper on steps (1063-flame-temper.sql, lit by 1142-temper-armed.sql): every Temper slot as the server holds it, the reader's rows the
     server's; a Level 25 hero has no rank bought and none open (rank 1 opens at Level 40: src/data/temper.js rankEvery) */
  const tp = R.IS.temperStepsOf(cs), tps = body.temper_steps;
  need('temper_steps', !!tp && !!tps && !!tp.weapon && Object.keys(tp).length === Object.keys(tps).length
    && Object.entries(tps).every(([k, v]) => !!tp[k] && tp[k].rank === v.rank && tp[k].cap === v.cap && tp[k].seated === (v.seated === true) && tp[k].nextAt === v.next_at)
    && tp.weapon.rank === 0 && tp.weapon.cap === 1 && tp.weapon.nextAt === 15,
    'temperStepsOf yields ' + JSON.stringify(tp) + ' from ' + JSON.stringify(tps));
  /* Imbuements are ON (1136-imbue-live.sql, lane/imbue-live): the server projects the section and its readers yield it: nothing worn yet
     (imbuesOf null), a fee for each imbuement whose slot wears a piece, each its band's own (src/core/imbue.js applyFee: the price
     hr_imbue_apply re-quotes and the Imbue press shows), and the band lock at this hero's Level for every imbuement. Switched off again,
     the section is null and this is red: the switch stays on. */
  const im = R.IS.imbueSectionOf(cs);
  need('imbues', !!body.imbues && !!im && R.IS.imbuesOf(cs) === null && Object.keys(im.worn).length === 0
    && Object.keys(R.IR.IMBUE_RULES).every((id) => typeof im.wearable[id] === 'boolean') && Object.keys(im.fees).length > 0
    && Object.entries(im.fees).every(([id, g]) => g === R.IMB.applyFee(R.IR.imbueBandOf(id))),
    'imbueSectionOf yields ' + JSON.stringify(im) + ' from ' + JSON.stringify(body.imbues));
  // the Hallmark step (2027-03-14-jewelry-hallmark.sql): the offers for the Fine pieces held (none here), the account's count and the day's limit
  const hm = R.JW.hallmarkOf(cs);
  need('hallmark', !!hm && Array.isArray(hm.offers) && hm.offers.length === 0 && hm.today === 0 && hm.perDay >= 1,
    'hallmarkOf yields ' + JSON.stringify(hm) + ' from ' + JSON.stringify(body.hallmark));
  // the ACCOUNT storage's space (2026-11-28-storage-chests.sql): used / cap and the next chest, the Storage window's line
  const dp = R.IS.depotOf(cs);
  need('depot', !!dp && dp.cap >= 1 && dp.used >= 0 && (dp.next === null || (dp.next.stacks >= 1 && dp.next.name.length > 0)),
    'depotOf yields ' + JSON.stringify(dp) + ' from ' + JSON.stringify(body.depot));
  // the account's one house (2026-11-29-house-home.sql): the property ladder and the rooms, the House window's ledger;
  // the storage chests ride the same depot section (src/session/home-sections.js)
  const ho = R.HO.homeOf(cs), ch = R.HO.chestsOf(cs);
  need('home', !!ho && ho.tier >= 0 && ho.tiers.length >= 1 && ho.tiers.every((t) => t.gold >= 1 && /^property\./.test(t.offer)) && ho.rooms.length >= 1
    && ho.rooms.every((r) => r.rungs >= 1 && (r.next === null || /^room\./.test(r.next.offer))) && !!ch && ch.chests.length >= 1,
    'homeOf yields ' + JSON.stringify(ho).slice(0, 200) + ' from ' + JSON.stringify(body.home).slice(0, 200));
  // ── lane S2: the alpha windows' and the party UI's sections (seeded by S2_SEED before the settle) ──
  need('name', typeof body.name === 'string' && R.IS.nameOf(cs) === SEED.name && (!h || h.hero.name === SEED.name),
    'name reads ' + JSON.stringify(R.IS.nameOf(cs)) + ' from ' + JSON.stringify(body.name) + ' (hero ' + JSON.stringify(h && h.hero.name) + ')');
  const ru = R.IS.rulesOf(cs);
  need('bag_rules', !!ru && ru.locked.has(SEED.lock) && ru.loot[SEED.loot] === 'sell',
    'rulesOf yields ' + JSON.stringify(ru && { locked: [...ru.locked], loot: ru.loot }) + ' from ' + JSON.stringify(body.bag_rules));
  const sh = R.IS.shopOf(cs);
  /* The Shop sells the outfitter's gear and the seed counter, never supplies (2026-11-02-shop-no-supplies.sql,
     2026-11-24-shop-outfitter.sql, 2026-11-25-shop-seeds.sql), and quotes no refill. Its gathering tools left with the nodes
     (the bench cut, 09-crafting 4.17: the re-rendered Shop catalogue sells no axe or pickaxe), so no tool is wanted. */
  need('shop', !!sh && sh.offers.length > 0 && sh.offers.every((o) => o.kind === 'tool' || o.kind === 'gear' || o.kind === 'seed')
    && sh.offers.some((o) => o.kind === 'gear') && sh.offers.some((o) => o.kind === 'seed')
    && sh.bids.size > 0 && !('refill' in body.shop),
    'shopOf yields ' + JSON.stringify(sh && { offers: sh.offers.length, bids: sh.bids.size }).slice(0, 300) + ' from ' + JSON.stringify(body.shop).slice(0, 200));
  const pr = R.IS.presetsOf(cs);
  const p0 = pr && pr.find((x) => x.preset === SEED.preset);
  need('hunt_presets', !!p0 && p0.name === SEED.presetName && p0.actionSet !== null && Object.keys(p0.gear).length > 0,
    'presetsOf yields ' + JSON.stringify(pr) + ' from ' + JSON.stringify(body.hunt_presets));
  const ro = R.IS.roleOf(cs);
  need('role', !!ro && ro.weapon !== null && R.PS.roleIdOf(cs) === ro.id, 'roleOf yields ' + JSON.stringify(ro) + ' from ' + JSON.stringify(body.role));
  const inv = R.PS.invitesOf(cs);
  need('party_invites', Array.isArray(inv) && inv.length === 1 && inv[0].from === SEED.inviter && inv[0].hunt === (body.party_invites[0].hunt ?? null),
    'invitesOf yields ' + JSON.stringify(inv) + ' from ' + JSON.stringify(body.party_invites));
  const pn = R.PS.noticesOf(cs);
  need('party_notices', Array.isArray(pn) && pn.length === 1 && pn[0].kind === 'left' && pn[0].who === SEED.inviter,
    'noticesOf yields ' + JSON.stringify(pn) + ' from ' + JSON.stringify(body.party_notices));
  /* The Services window's readers (src/session/item-sections.js). */
  const tb = R.IS.huntBlockOf(cs);
  need('time_blocks', !!tb && isNum(tb.boughtToday) && isNum(tb.perDay) && isNum(tb.blockMs) && (tb.available ? isNum(tb.price) : typeof tb.why === 'string'),
    'huntBlockOf yields ' + JSON.stringify(tb) + ' from ' + JSON.stringify(body.time_blocks));
  /* hall_works (1099-hall-work-buy.sql, 1103-works-rule-switch.sql): every hero reads its account's works, none owned, the server's rows (the data's, src/data/hall-works.js),
     the next one quoted (the House's Buy reads it through hallWorksOf, src/session/hall-works-sections.js) */
  const hwk = R.HW.hallWorksOf(cs);
  need('hall_works', !!hwk && hwk.owned === 0 && hwk.count === R.HWD.HALL_WORKS.rows.length && hwk.count === body.hall_works.count && !!hwk.next && hwk.next.work === 0 && hwk.next.price === body.hall_works.next.price,
    'hallWorksOf yields ' + JSON.stringify(hwk) + ' from ' + JSON.stringify(body.hall_works));
  /* The Game Master's section (2027-03-13-gm-tools.sql): the key stands on every envelope, and a real hero reads false. */
  need('gm', 'gm' in body && body.gm === null && R.CS.gmOf(cs) === false, 'gmOf yields ' + JSON.stringify(R.CS.gmOf(cs)) + ' from ' + JSON.stringify(body.gm));
  /* The server switches on for this account (2027-03-21-feature-switches.sql): a list of ids. The client reads none since the bench cut took
     the one use a switch hid (an item's guarantee line); the chain as applied holds jewel_guarantees off, so no hero is sent it on. */
  const sw = body.features;
  need('features', Array.isArray(sw) && sw.length > 0 && sw.every((x) => typeof x === 'string') && !sw.includes('jewel_guarantees'),
    'the features section is ' + JSON.stringify(sw));
  /* the Characters window's Rename (2026-12-04-hero-rename.sql): what a new name costs this hero now */
  const rn = R.IS.renameOf(cs);
  need('rename', !!rn && rn.free === true && rn.price === 0 && isNum(rn.fullPrice) && rn.fullPrice > 0 && isNum(rn.level) && typeof rn.available === 'boolean',
    'renameOf yields ' + JSON.stringify(rn) + ' from ' + JSON.stringify(body.rename));
  const bl = R.IS.blessingsOf(cs);
  /* ONE Blessing (1063-level-costs.sql: hr_blessings_view's one-row `tiers`, tier 1; the three tiers and their tables are gone) */
  need('blessings', !!bl && isNum(bl.permille) && bl.tiers.length === 1 && bl.tiers[0].tier === 1 && bl.freeUntil !== null && bl.tiers.every((t) => isNum(t.price) && isNum(t.permille)),
    'blessingsOf yields ' + JSON.stringify(bl) + ' from ' + JSON.stringify(body.blessings));
  // the Character window (2026-10-25-character-sheet.sql): before any `sheet` call the sheet is not fresh
  const csh = R.CS.characterSheetOf(cs);
  need('character_sheet', !!csh && isNum(body.character_sheet.level) && isNum(body.character_sheet.max_hp) && !!csh.bestiary && csh.bestiary.total > 0,
    'characterSheetOf yields ' + JSON.stringify(csh) + ' from ' + JSON.stringify(body.character_sheet));
  const of = R.CS.outfitOf(cs);
  need('outfit', !!of && of.owned.has('knight') && of.owned.has('witch'), 'outfitOf (a premium character) yields ' + JSON.stringify(of && [...of.owned]) + ' from ' + JSON.stringify(body.outfit));
  need('death_log', Array.isArray(R.CS.deathLogOf(cs)), 'deathLogOf reads no death_log: ' + JSON.stringify(body.death_log));
  /* `now`, the envelope's own server stamp (hr_state_of): the problem report states the envelope's
     age from it (src/shell/report-model.js). A date, from this run's database clock. */
  const stamp = Date.parse(String(cs.read('now') || ''));
  need('now', Number.isFinite(stamp) && Math.abs(stamp - Date.now()) < 24 * 3600000, 'the envelope stamp `now` reads ' + JSON.stringify(body.now) + ' (not a date of this run)');
  // the vitals strip out of a hunt (core rebuild `vitals`): max HP and mana, mana full in town
  const tv = R.CS.heroVitalsOf(cs);
  need('vitals', !!tv && isNum(tv.hpMax) && isNum(tv.manaMax) && isNum(tv.level) && (tv.hunting || tv.mana === tv.manaMax),
    'heroVitalsOf yields ' + JSON.stringify(tv) + ' from ' + JSON.stringify(body.vitals));
  /* THE LEVEL IS THE SERVER'S OWN BLOCK (lane/c-level-from-server): the real envelope states { xp, level, into, need }, the
     client's one reader takes all four as they stand, and it is the Level the server's vitals are worked from. */
  const lb = body.level, lr = R.CS.levelOf(cs);
  need('level', !!lb && !!lr && isNum(lb.level) && lr.level === lb.level && lr.xp === lb.xp && lr.into === lb.into && lr.need === lb.need
    && tv.level === lb.level && tv.into === lb.into && tv.need === lb.need && body.vitals.level === lb.level && lb.xp === body.state.level_xp,
    'levelOf yields ' + JSON.stringify(lr) + ' from the envelope\'s level block ' + JSON.stringify(lb) + ' (vitals ' + JSON.stringify(body.vitals) + ', state.level_xp ' + JSON.stringify(body.state && body.state.level_xp) + ')');
  /* the live events (2027-03-22-live-events.sql, 1043-hearthrise.sql hr_live_events_view; src/shell/live-events-view.js reads it for the
     plate, the Hunts lines and the ground's page): the Hearthrise, switched on and holding now, not yet lit, so at the size the fire would
     light at (an empty fire: the floor), as the reader takes it (null when every switch is off) */
  const le = R.LE.liveEventsOf(cs);
  const hr = le && le.find((e) => e.id === 'hearthrise');
  need('live_events', !!hr && hr.type === 'xp_bonus' && hr.dial === 'xpPm' && hr.pm === 1100 && hr.live === true && hr.scope.includes('world')
    && hr.sized === 'fire' && hr.lit === false && hr.startsMs < Date.now() && hr.endsMs > Date.now(), 'liveEventsOf yields ' + JSON.stringify(le) + ' from ' + JSON.stringify(body.live_events));
  /* what the Game Master announced (2071-gm-notices.sql hr_notices_view; src/shell/notice-watch.js and notice-bar.js read it through noticesOf): one shutdown planned */
  const nt = R.NS.noticesOf(cs), dn = nt[0];
  need('notices', nt.length === 1 && dn.kind === 'shutdown' && dn.state === 'on' && dn.text === 'Back soon.' && dn.startsMs > Date.now() && dn.untilMs - dn.startsMs === 20 * 60000 && dn.changedMs > 0,
    'noticesOf yields ' + JSON.stringify(nt) + ' from ' + JSON.stringify(body.notices));
  /* the Great Hearth's fire (1043-hearthrise.sql hr_hearth_fire_view; live-events-view.js fireLines on the Hearth tab): an empty fire's marks,
     goal, the fuel to its first mark and the size it would light at */
  const fire = R.LE.fireOf(cs);
  need('hearth_fire', !!fire && fire.marks === 0 && fire.of === 5 && fire.fuel === 0 && fire.goal > 0 && fire.need > 0 && fire.pm === 1100 && fire.full === false,
    'fireOf yields ' + JSON.stringify(fire) + ' from ' + JSON.stringify(body.hearth_fire));
  /* the world boss (1562-world-boss.sql hr_world_boss_view; src/session/world-boss.js, the Hunts window's panel): his window holds now, the pool is
     whole, two marks' points are in and neither is taken, and his damage mark runs */
  const wb = R.WB.worldBossOf(cs);
  need('world_boss', !!wb && wb.live === true && wb.rehearsal === false && wb.minLevel === 13 && wb.startsMs < Date.now() && wb.endsMs > Date.now() && wb.nextMs > wb.endsMs
    && !!wb.pool && wb.pool.size > 0 && wb.pool.left === wb.pool.size && wb.pool.fell === false && wb.points === 6000 && wb.due === 2 && wb.buffMs > Date.now()
    && wb.marks.length === 3 && wb.marks.every((m) => m.claimed === false), 'worldBossOf yields ' + JSON.stringify(wb) + ' from ' + JSON.stringify(body.world_boss));
  /* the clan boss (2785-clan-boss.sql hr_clan_boss_view; src/session/clan-boss.js, the Clan window's tab): the seeded clan's fight stands, this account an hour in and
     its clan's leader, one attack Broken with its Counter named, the others' unnamed */
  const kb = R.CB.clanBossOf(cs), kf = kb && kb.fight, ka = (id) => kf && kf.attacks.find((a) => a.id === id);
  need('clan_boss', !!kf && kf.live === true && kf.left === kf.size - 1000 && kf.size === 4000 && kf.endsMs > Date.now() && kf.joinMs < kf.endsMs && kb.clan === true && kb.canCall === false && kb.nextCallMs > Date.now()
    && kb.capMs === 8 * 3600000 && kb.rewardMs === 2 * 3600000 && kb.minLevel === 10 && kb.hours === 72 && kb.luck === 20 && !!kb.mine && kb.mine.ms === 5 * 3600000 && kb.mine.points === 1000 && kb.mine.mayClaim === false
    && !!kb.owed && kb.owed.qty === 2 && kf.members.length === 1 && kf.members[0].me === true && kf.members[0].heroes === 4 && kf.attacks.length === 3 && ka('drain_ambush').by === 'Wren' && ka('drain_ambush').counter === 'hunters_mark'
    && ka('sewer_fever').n === 7 && ka('sewer_fever').counter === null, 'clanBossOf yields ' + JSON.stringify(kb) + ' from ' + JSON.stringify(body.clan_boss));
  /* quiet presence for the account (1045-ground-presence.sql hr_presence_view; the Friends window's switch reads it), and who may whisper to it and
     invite it (1682-contact-picks.sql): everyone, until the player picks */
  need('presence', !!body.presence && body.presence.quiet === false && body.presence.whispers === 'everyone' && body.presence.invites === 'everyone',
    'the presence section reads ' + JSON.stringify(body.presence));
  /* the Farm window (2026-11-26-farm-window.sql): a fresh hero's field — room for 2 plots at the Camp, tier 1, the tier-2 price */
  const fl = R.FS.farmLandOf(cs, 0);
  need('farm_land', !!fl && fl.cap >= 2 && fl.plotLevel >= 1 && fl.plots instanceof Map && (fl.plotLevel >= 5 || (!!fl.upgrade && fl.upgrade.gold > 0 && fl.upgrade.farming > 0)),
    'farmLandOf yields ' + JSON.stringify(fl && { cap: fl.cap, plotLevel: fl.plotLevel, upgrade: fl.upgrade, plots: fl.plots.size }) + ' from ' + JSON.stringify(body.farm_land));
  /* Tend the field (1017-tend-the-field.sql): the server's bill for that field (a fresh field: nothing ready, two empty plots, no gold) */
  const ft = R.FT.farmTendOf(cs);
  need('farm_tend', !!ft && Array.isArray(ft.harvest) && Array.isArray(ft.water) && ft.gold === 0 && ft.choices instanceof Map
    && ft.empty.length === (fl ? fl.cap - fl.plots.size : -1) && ft.empty.every((e) => e.why === 'unplanted'),
    'farmTendOf yields ' + JSON.stringify(ft && { ...ft, choices: [...ft.choices.values()] }) + ' from ' + JSON.stringify(body.farm_tend));
  /* Tamsin's tally (2026-12-23-tally-tasks.sql): the cellar task taken in town, counted by six minutes of real settles */
  const ta = R.TS.tallyOf(cs);
  const tc = ta && ta.held.find((x) => x.task === 'cellar_giant_rats');
  need('tally', !!ta && ta.perDay === 3 && ta.heldMax === 3 && ta.weight === 'light' && ta.order.length === 6 && !!tc && tc.kills > 0 && tc.kills <= tc.target,
    'tallyOf yields ' + JSON.stringify(ta) + ' from ' + JSON.stringify(body.tally));
  /* hunt_settle (the player door's own member answer, hunt-settle.js): the settle names `found` only when a piece landed (trait_drops LIT
     at the chain end by 1136-arm-traits.sql; the Mill Cellar rolls no Trait), so the drop moment (piece-sections.js foundNowOf) reads none; and the
     LIT `pieces` section (1136) reads the account's list, empty for a fresh hero, with the day's sales (piece-verbs-db and piece-client read
     a held piece) */
  const hsb = body.hunt_settle;
  need('hunt_settle', (hsb === null || hsb === undefined || (typeof hsb === 'object' && !('found' in hsb))) && R.PC.foundNowOf(cs).length === 0,
    'foundNowOf yields ' + JSON.stringify(R.PC.foundNowOf(cs)) + ' from ' + String(JSON.stringify(hsb)).slice(0, 200));
  const pc = R.PC.piecesOf(cs);
  need('pieces', !!body.pieces && Array.isArray(body.pieces.pieces) && !!pc && pc.pieces.length === 0 && isNum(pc.sellLeft) && R.PC.freePiecesOf(cs).length === 0,
    'piecesOf yields ' + JSON.stringify(pc) + ' from ' + JSON.stringify(body.pieces));
  /* flame (1063-flame-temper.sql, restated by 1074-inner-flame-luck.sql with `hunts`): LIT at the chain end (1160-arm-inner-flame.sql), so
     the reader yields the server's own numbers (Level, height, room, luck, burn rate, stoke rule, fuel bands) and the hero's hunts as the server
     lists them, and no hunt the server did not list (tests/flame-client.mjs reads a planted section, tests/flame-settle-db.mjs the server) */
  const fo = R.FL.flameOf(cs), fb = body.flame;
  const fh = fb && Array.isArray(fb.hunts) && fb.hunts[0] ? R.FL.flameHuntOf(cs, fb.hunts[0].session) : null;
  need('flame', !!fb && !!fo && fo.level === fb.level && fo.height === fb.height && fo.room === fb.room && fo.luckPm === fb.luck_pm
    && fo.burnPpm === fb.burn_ppm && fo.keep === fb.stoke.keep && JSON.stringify(Object.keys(fo.fuel).sort()) === JSON.stringify(Object.keys(fb.fuel).sort())
    && fo.hunts.length === fb.hunts.length && fb.hunts.length > 0 && !!fh && fh.units === fb.hunts[0].units
    && R.FL.flameHuntOf(cs, '00000000-0000-4000-8000-000000000000') === null,
    'flameOf yields ' + JSON.stringify(fo) + ' from ' + JSON.stringify(fb));
  /* trade_jobs (1073-k1-job-slice.sql): LIT at the chain end (1079-one-town-work-cut.sql's last statement), so every hero reads its company's
     trades, each the server's own XP and Level, and a hunter reads no job. Its quotes, last job and stock are hr_trade_job_quotes' (jobsContract). */
  const jobsSec = R.TJ.tradeJobsOf(cs), jobsRaw = (body.trade_jobs || {}).trades || {};
  need('trade_jobs', !!jobsSec && jobsSec.job === null && Object.keys(jobsSec.trades).length >= 9
    && JSON.stringify(Object.keys(jobsSec.trades).sort()) === JSON.stringify(Object.keys(jobsRaw).sort())
    && Object.entries(jobsSec.trades).every(([k, t]) => t.level >= 1 && t.level === jobsRaw[k].level && t.xp === jobsRaw[k].xp)
    && R.TJ.tradeLevelOf(cs, 'farming') === jobsRaw.farming.level && !('recipes' in body.trade_jobs),
    'tradeJobsOf yields ' + String(JSON.stringify(jobsSec)).slice(0, 300) + ' from ' + String(JSON.stringify(body.trade_jobs)).slice(0, 300));
  return out;
}

/* The `sheet` verb's answer: the engine's numbers, fresh, and a fall the server kept. */
function sheetContract(R, cs, body) {
  const out = [];
  const need = (sec, cond, msg) => { if (!cond) out.push({ sec, msg }); };
  const sh = R.CS.characterSheetOf(cs);
  const c = sh && sh.combat;
  need('character_sheet', !!sh && sh.fresh && !!c && !!c.damage && c.damage.max >= 1 && !!c.damageHalls && c.damageHalls.max >= 1 && c.defence !== null && c.accuracyPct !== null
    && c.critPct !== null && !!c.role,
    'after the sheet verb characterSheetOf yields ' + JSON.stringify(sh) + ' from ' + JSON.stringify(body.character_sheet));
  const ss = R.IS.setupSlotsOf(cs);
  need('setup_slots', !!ss && isNum(ss.count) && isNum(ss.max) && ss.count === ss.max,
    'setupSlotsOf yields ' + JSON.stringify(ss) + ' from ' + JSON.stringify(body.setup_slots));
  const tt = R.CS.titlesOf(cs);
  need('titles', !!tt && tt.rows.length > 0 && tt.rows.every((r) => isNum(r.price) && isNum(r.kills) && isNum(r.have)),
    'titlesOf yields ' + JSON.stringify(tt) + ' from ' + JSON.stringify(body.titles));
  /* talents (1946-talent-roads.sql; the switch is src/data/roads.js ROAD_RULES.live, read through the data the catalogue is generated from).
     DARK: the server projects null and the reader yields null (the window stays hidden). LIT: this account's first hero has not chosen how its
     points are spent (`asks`), so every point its Level gives is left on the weapon type in hand, and a reset has a quote */
  const tlr = R.TL.talentsOf(cs), tls = body.talents;
  need('talents', R.TD.ROAD_RULES.live === true
    ? !!tlr && !!tls && tls.live === true && tlr.level === tls.level && !!tlr.hand && tlr.hand === tls.hand && JSON.stringify(tlr.points) === JSON.stringify({ ...R.RO.pointsAt(tls.level), both: R.RO.bothAt(tls.level) })
      && tlr.asks === true && tlr.auto === false && tlr.refunded === 0 && R.TL.leftOf(tlr) === tlr.points.road + tlr.points.hearth && R.TL.leftOf(tlr) > 0 && !!tlr.reset
    : tls === null && tlr === null,
    'talentsOf yields ' + JSON.stringify(tlr) + ' from ' + JSON.stringify(tls));
  /* pieces (1071-trait-pieces.sql, 1072-piece-verbs.sql), the sheet's envelope too: lit (1136-arm-traits.sql), and a hero that holds no
     piece reads none worn */
  need('pieces', !!body.pieces && Array.isArray(body.pieces.pieces) && !!R.PC.piecesOf(cs) && R.PC.wornPieceOf(cs, 'body') === null,
    'piecesOf yields ' + JSON.stringify(R.PC.piecesOf(cs)) + ' from ' + JSON.stringify(body.pieces));
  /* weapon_glow (1101-weapon-glow.sql): a hero with none owned shows none and quotes the first gold tier at the server's price */
  const wg = R.WG.weaponGlowOf(cs);
  need('weapon_glow', !!wg && wg.owned.length === 0 && wg.shown === null && !!wg.next && isNum(wg.next.price) && wg.next.price > 0,
    'weaponGlowOf yields ' + JSON.stringify(wg) + ' from ' + JSON.stringify(body.weapon_glow));
  /* mounts (1569-mounts.sql hr_mounts_view): projected and null while the `mounts` switch is off, and the reader yields no section */
  need('mounts', 'mounts' in body && body.mounts === null && R.MT.mountsOf(cs) === null,
    'mountsOf yields ' + JSON.stringify(R.MT.mountsOf(cs)) + ' from ' + JSON.stringify(body.mounts));
  /* daily (3593-daily-rewards.sql hr_daily_view) and pup (3595-wolf-pup.sql hr_pup_view), after the first claim (seedS2): the second reward is next and waits, the
     first is read back, and the pup it brought follows this hero */
  const dr = R.DR.dailyOf(cs), pp = R.HL.pupOf(cs);
  need('daily', !!dr && dr.n === 2 && dr.ready === false && dr.gives.length === 3 && !!dr.last && dr.last.pick === 'borax' && dr.last.qty === 1 && Number.isFinite(Date.parse(dr.endsAt)),
    'dailyOf yields ' + JSON.stringify(dr) + ' from ' + JSON.stringify(body.daily));
  need('pup', !!pp && pp.slot === 0 && pp.stage === 1 && R.HL.heroPup(cs) === 1, 'pupOf yields ' + JSON.stringify(pp) + ' from ' + JSON.stringify(body.pup));
  /* tally_party (1177-tally-party.sql): a hero in no party reads its setting off and no card */
  const tp = R.TP.tallyPartyOf(cs);
  need('tally_party', !!tp && tp.follow === false && tp.asks.length === 0, 'tallyPartyOf yields ' + JSON.stringify(tp) + ' from ' + JSON.stringify(body.tally_party));
  /* hunt_equip (1175-hunt-equip.sql hr_hunt_equip_view): a hunter that put nothing on in its hunt has nothing on its way; the section is
     projected (the key is there, null) and the reader yields none */
  need('hunt_equip', 'hunt_equip' in body && body.hunt_equip === null && Array.isArray(R.HE.huntEquipOf(cs)) && R.HE.huntEquipOf(cs).length === 0,
    'huntEquipOf yields ' + JSON.stringify(R.HE.huntEquipOf(cs)) + ' from ' + JSON.stringify(body.hunt_equip));
  /* quests (3592-account-quests.sql): a new account's First Steps, nothing claimed, the first one open and every piece it gives a real item */
  const qs = R.QS.questsOf(cs);
  need('quests', !!qs && qs.claimed.size === 0 && qs.step === 1 && qs.open.length === 1 && qs.open[0].id === 'mill_cellar' && qs.open[0].gives.length > 0,
    'questsOf yields ' + JSON.stringify(qs && { ...qs, claimed: [...qs.claimed] }) + ' from ' + JSON.stringify(body.quests));
  const dl = R.CS.deathLogOf(cs);
  need('death_log', !!dl && dl.length === 1 && dl[0].monster === 'rat' && dl[0].xp === 5 && !!dl[0].hunt,
    'deathLogOf yields ' + JSON.stringify(dl) + ' from ' + JSON.stringify(body.death_log));
  return out;
}
/* The envelope keys CONTRACT covers (with the settle-response keys). */
export const CONTRACT_KEYS = Object.freeze(['hunt', 'hunt_track', 'hunt_events', 'hunt_server_now_ms', 'hunt_settings', 'hunt_analyzer',
  'party', 'party_people', 'stamina', 'premium', 'account', 'inventory', 'equipment', 'skills', 'state', 'bank', 'buffs', 'hero_slots',
  'name', 'bag_rules', 'shop', 'hunt_presets', 'role', 'party_invites', 'party_notices', 'time_blocks', 'blessings',
  'progress', 'character_sheet', 'outfit', 'death_log', 'vitals', 'hunt_bests', 'hunt_target_kind', 'depot', 'home', 'now', 'farm_land', 'farm_tend', 'bench_run', 'rename', 'tally',
  'skill_inputs', 'setup_slots', 'titles', 'temper_steps', 'imbues', 'bag_expand', 'gm', 'hallmark', 'level', 'skill_levels', 'live_events', 'notices', 'training', 'factions', 'hunt_after', 'boss_halls',
  'tally_party', 'tower', 'key_ring', 'entry_gates', 'catacomb', 'features', 'hearth_fire', 'presence', 'company', 'hunt_setup', 'recruits', 'danger',
  'work_day', 'gold_estimate', 'watched', 'talents', 'pieces', 'hunt_settle', 'trade_jobs', 'flame', 'weapon_glow', 'mounts', 'hall_works', 'hunt_equip',
  'leave_then', 'crowns', 'world_boss', 'clan_boss', 'job_then', 'daily', 'pup', 'quests', 'job_queue']);

/* What lane S2's sections are seeded with before the settle (each verb through the real RPC). */
const SEED = Object.freeze({ name: 'Contract Hero', inviter: 'Contract Inviter', lock: 'cooked_shrimp', loot: 'normal_log',
  preset: 0, presetName: 'Contract set' });   // number 0 is open at any free count (hr_setup_locked)
async function seedS2(db, M, H) {
  const ok = async (uid, sql, params) => {
    await db.query("select set_config('request.jwt.claim.sub', $1, true)", [uid]);
    const r = await H.one(db, sql, params);
    if (!r || r.ok !== true) throw new Error('S2 seed refused: ' + sql.slice(0, 60) + ' -> ' + JSON.stringify(r));
    return r;
  };
  const me = H.UIDS[0], other = H.UIDS[2];
  await db.query('delete from public.hr_rate_counters');
  await ok(me, 'select public.hr_character_name_set(0, $1, gen_random_uuid())', [SEED.name]);
  /* (the lock and the loot rule are set in town, before Enter: realBody's beforeEnter; 1130-lever-sweep.sql refuses them in a hunt) */
  /* An invite to this character, found by its name (the first invite makes the inviter's party). */
  await H.character(db, M, other, { inv: {} });
  await ok(other, 'select public.hr_character_name_set(0, $1, gen_random_uuid())', [SEED.inviter]);
  await ok(other, 'select public.hr_hunt_party_invite(0, $1, gen_random_uuid())', [SEED.name]);
  await db.query("select set_config('request.jwt.claim.sub', '', true)");
  /* A notice to this character: what the other player's move did (the verbs write it; PF-NOTICE plays them). */
  await db.query("select public.hr_party_notice($1, 0, 'left', $2, 0)", [me, other]);
  /* hunt_bests: a slower half hour before it (500 XP, no coins), so the next one beats a best */
  const past = async (h, xp, coins) => {
    const id = await H.one(db, "insert into public.hunt_sessions (user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at, ended_at, end_reason) "
      + "select $1, 0, 'mill_cellar', t, t, t + interval '30 minutes', t + interval '30 minutes', t + interval '30 minutes', 'left' from (select now() - $2::interval as t) q returning id", [me, h]);
    await db.query('insert into public.hunt_session_tally (session_id, user_id, slot, xp, coins) values ($1, $2, 0, $3::jsonb, $4)', [id, me, JSON.stringify({ level: xp }), coins]);
    await db.query('select public.hr_hunt_best_fold($1)', [id]);
  };
  /* daily and pup: the first of the Premium daily rewards, taken by the verb while it hunts, so it lies in Storage */
  if (await H.one(db, "select public.hr_feature_on('daily_reward', $1)", [me])) await ok(me, "select public.hr_daily_claim(0, 1, 'borax')");
  await db.query("select set_config('request.jwt.claim.sub', '', true)");
  await past('3 hours', 500, 0);
  /* hunt_bests: an earlier 30-minute solo hunt on the Mill Cellar, finished and folded by the server's own fold
     (2026-11-04-hunt-bests.sql): 1,000 XP and 100 gp of coins in half an hour = 2,000 XP and 200 gp an hour. */
  await past('2 hours', 1000, 100);
  /* progress: the lifetime counters as the server's own triggers write them at a hunt's end and a Rare's find (1533-lifetime-hunting.sql hr_life_hunt,
     hr_life_rare; its self-check proves the writing). The hunts above are planted already ended, so nothing fired. */
  await db.query("insert into public.player_progress (user_id, slot, kind, key, period_key, value, state, updated_at) select $1, 0, 'stat', k, '', v, 'active', now() "
    + "from (values ('life:hunts', 2::bigint), ('life:hunt_ms', 3600000), ('life:rares', 1)) as x(k, v)", [me]);
}

/* Every section key a client reader reads, from the source. */
export function clientReadKeys(root) {
  const keys = new Set();
  const re = /\b(?:read|section)\(\s*(?:cs\s*,\s*)?'([a-z_]+)'\s*\)/g;
  const walk = (d) => {
    for (const n of readdirSync(join(root, d))) {
      const p = d + '/' + n;
      if (statSync(join(root, p)).isDirectory()) { if (!['core', 'data'].includes(n)) walk(p); continue; }
      if (!p.endsWith('.js')) continue;
      const s = readFileSync(join(root, p), 'utf8');
      let m;
      while ((m = re.exec(s)) !== null) keys.add(m[1]);
    }
  };
  walk('src');
  return keys;
}

async function readers(root) {
  const u = (p) => pathToFileURL(join(root, p)).href;
  return {
    HS: await import(u('src/session/hunt-sections.js')), IS: await import(u('src/session/item-sections.js')),
    SK: await import(u('src/data/skills.js')),
    PS: await import(u('src/session/party-sections.js')), ACC: await import(u('src/session/account-session.js')),
    CS: await import(u('src/session/character-sections.js')), FS: await import(u('src/session/farm-sections.js')), FT: await import(u('src/session/farm-tend.js')), HO: await import(u('src/session/home-sections.js')),
    TS: await import(u('src/session/tally-sections.js')), JW: await import(u('src/session/jewelry-sections.js')), WB: await import(u('src/session/world-boss.js')), CB: await import(u('src/session/clan-boss.js')), LE: await import(u('src/session/live-event-sections.js')), NS: await import(u('src/session/notice-sections.js')),
    TR: await import(u('src/session/training-sections.js')), FX: await import(u('src/session/faction-sections.js')),
    TWR: await import(u('src/session/tower-sections.js')), CAT: await import(u('src/session/catacomb-sections.js')),
    HA: await import(u('src/session/hunt-after-sections.js')), JT: await import(u('src/session/job-then-sections.js')), WQ: await import(u('src/session/job-queue.js')), CO: await import(u('src/session/company-sections.js')), DG: await import(u('src/session/danger-sections.js')),
    GE: await import(u('src/session/gold-estimate-sections.js')), HW: await import(u('src/session/hall-works-sections.js')),
    RC: await import(u('src/session/recruit-sections.js')), LT: await import(u('src/session/leave-then-sections.js')),
    CR: await import(u('src/session/crowns-sections.js')),
    TL: await import(u('src/session/talent-sections.js')),
    TD: await import(u('src/data/roads.js')), RO: await import(u('src/core/roads.js')),
    WG: await import(u('src/session/weapon-glow-sections.js')),
    MT: await import(u('src/session/mount-sections.js')),
    DR: await import(u('src/session/daily-reward.js')), HL: await import(u('src/session/hero-look.js')),
    CIF: await import(u('src/shell/windows/character/iron-facts.js')),
    TP: await import(u('src/session/tally-party.js')), QS: await import(u('src/session/quest-sections.js')),
    HW: await import(u('src/session/hall-works-sections.js')), HWD: await import(u('src/data/hall-works.js')),
    PC: await import(u('src/session/piece-sections.js')),
    HE: await import(u('src/session/hunt-equip-sections.js')),
    FL: await import(u('src/session/flame-sections.js')),
    TJ: await import(u('src/session/trade-sections.js')), JQ: await import(u('src/session/job-quotes.js')), TI: await import(u('src/session/trade-intents.js')),
    BQ: await import(u('src/session/boss-quote.js')), BHL: await import(u('src/data/boss-halls.js')),
    GT: await import(u('src/session/gate-sections.js')), BC: await import(u('src/data/boss-calls.js')),
    CFG: await import(u('src/session/config.js')), CSN: await import(u('src/session/character-session.js')),
    M: await import(u('src/data/monsters.js')), SHOP: await import(u('src/data/shops.js')),
    TC: await import(u('src/core/trades.js')),
    IMB: await import(u('src/core/imbue.js')), IR: await import(u('src/data/imbue-rules.js')),
  };
}

/* The real body: a premium two-hero party, six minutes settled, then ONE player-door settle. */
async function realBody(db, M, H) {
  const P = { ...H.STRONG, premium: true, talentAsks: true, options: { gather_share: 10,
    stop_rules: [{ conditions: [{ metric: 'self_hp_pct', op: 'lt', value: 1 }], join: 'and', forMs: 60000 }] } };
  /* The named setup is saved in TOWN, before the hunt opens: hr_hunt_preset_save refuses an open hunt (hunt_open). */
  const h = await H.hunter(db, M, { party: [{ ...P }, { ...P }], beforeEnter: async () => {
    await db.query("select set_config('request.jwt.claim.sub', $1, true)", [H.UIDS[0]]);
    const r = await H.one(db, 'select public.hr_hunt_preset_save(0, $1, $2, gen_random_uuid())', [SEED.preset, SEED.presetName]);
    if (!r || r.ok !== true) throw new Error('S2 seed refused: the setup save in town -> ' + JSON.stringify(r));
    /* Tamsin's cellar task, taken at her board in town (2026-12-23-tally-tasks.sql): the settles count its rats. */
    const tt = await H.one(db, "select public.hr_tally_accept(0, 'cellar_giant_rats', 'light', gen_random_uuid())");
    if (!tt || tt.ok !== true) throw new Error('S2 seed refused: the tally take in town -> ' + JSON.stringify(tt));
    /* The First target on the Cellar (2027-04-22-target-kind.sql), named in town: the Giant Rat (the fixture ground's rows: rats and a wolf). */
    const fk = await H.one(db, "select public.hr_hunt_target_kind_set(0, 'mill_cellar', 'rat', gen_random_uuid())");
    if (!fk || fk.ok !== true) throw new Error('S2 seed refused: the First target in town -> ' + JSON.stringify(fk));
    /* A lock and a loot plan, set in town (1130-lever-sweep.sql, Security 2026-12-04 E-2: a settle reads them, so a hunt refuses them) */
    const lk = await H.one(db, 'select public.hr_item_lock(0, $1, true, gen_random_uuid())', [SEED.lock]);
    if (!lk || lk.ok !== true) throw new Error('S2 seed refused: the lock in town -> ' + JSON.stringify(lk));
    const lr = await H.one(db, "select public.hr_loot_rule_set(0, $1, 'sell', gen_random_uuid())", [SEED.loot]);
    if (!lr || lr.ok !== true) throw new Error('S2 seed refused: the loot plan in town -> ' + JSON.stringify(lr));
  } });
  /* Monsters are units only mid-pull: sample the pose after every tick so the monster path is proven. */
  const poses = [];
  for (const t of H.ticksOf(30000, 6 * 60000)(h.from)) {
    await H.settleTo(db, M, t);
    poses.push(await H.one(db, 'select public.hr_hunt_section_view($1::uuid, 0)', [H.UIDS[0]]));
  }
  /* what each seat took: with two tanks an enemy goes to the one that holds the pull (2026-12-26), so the other may take nothing */
  const took = (await db.query("select user_id, coalesce((taken->>'total')::bigint, 0)::int as n from public.hunt_session_tally")).rows;
  await seedS2(db, M, H);
  /* LIVE EVENTS (1043-hearthrise.sql): the XP switch on for everyone and the Hearthrise's window holding now (inside this test's
     transaction only), so the section lists it and the fire is projected; set AFTER the settle above, so no settle number moves. */
  await db.query("update public.hr_feature_switches set scope = 'everyone', updated_at = now() where switch_id = 'event_xp_bonus'");
  await db.query("update public.hr_live_events set first_at = now() - interval '1 hour', every_days = null where event_id = 'hearthrise'");
  await db.query("insert into public.hr_gm_notices (kind, words, starts_at, minutes, in_game) values ('shutdown', '{\"en\":\"Back soon.\"}', now() + interval '1 hour', 20, true)");
  /* THE WORLD BOSS (1562-world-boss.sql): his switch on for everyone, his window holding now, 6,000 points in it and his mark running, inside this test only */
  await db.query("update public.hr_feature_switches set scope = 'everyone', updated_at = now() where switch_id = 'event_world_boss'");
  await db.query("update public.hr_live_events set first_at = now() - interval '1 hour' where event_id = 'mossback'");
  await db.query('select public.hr_world_boss_tick()');
  await db.query(`insert into public.hr_world_boss_shares (window_start, user_id, milli, hero_falls)
    select max(w.window_start), $1::uuid, 6000000, 1 from public.hr_world_boss_windows w`, [H.UIDS[0]]);
  await db.query("insert into public.hr_world_boss_accounts (user_id, buff_until) values ($1::uuid, now() + interval '1 day')", [H.UIDS[0]]);
  /* THE CLAN BOSS (2785-clan-boss.sql): his switch on for everyone, this account's clan three quarters through him, inside this test only */
  await db.query("update public.hr_feature_switches set scope = 'everyone', updated_at = now() where switch_id = 'clan_boss'");
  const clan = await H.one(db, "insert into public.clans (id, name, created_by) values (gen_random_uuid(), 'Contract Clan', $1) returning id", [H.UIDS[0]]);
  await db.query("insert into public.clan_members (clan_id, user_id, role, joined_at) values ($1, $2, 'leader', now() - interval '1 day')", [clan, H.UIDS[0]]);
  const fight = await H.one(db, `insert into public.hr_clan_boss_fights (id, clan_id, week, ends, size, dealt, counts, broken, board) values (gen_random_uuid(), $1, public.hr_clan_week_start(now()), now() + interval '60 hours', 4000, 1000,
    '{"sewer_fever": 7}', '[{"id": "drain_ambush", "by": "Wren"}]', jsonb_build_array(jsonb_build_object('u', $2::text, 'name', 'Contract Hero', 'level', 12, 'heroes', 4, 'ms', 18000000, 'points', 1000))) returning id`, [clan, H.UIDS[0]]);
  await db.query('insert into public.hr_clan_boss_fighters (fight_id, user_id, week, slot, level, heroes, milli, fight_ms, falls) values ($1, $2, public.hr_clan_week_start(now()), 0, 12, 4, 1000000, 18000000, 12)', [fight, H.UIDS[0]]);
  await db.query('insert into public.hr_clan_boss_luck (user_id, bonus) values ($1, 20)', [H.UIDS[0]]);
  /* THE FACTIONS (2027-04-23-faction-section.sql): their switch on for everyone, inside this test's transaction only. */
  await db.query("update public.hr_feature_switches set scope = 'everyone', updated_at = now() where switch_id = 'factions'");
  /* THE BURNING TOWER (2027-04-28-tower-section.sql) and THE KEY RING (2027-04-27-tower-chest.sql), whose section rides the Tower's switch:
     on for everyone, inside this test's transaction only. */
  await db.query("update public.hr_feature_switches set scope = 'everyone', updated_at = now() where switch_id = 'burning_tower'");
  /* THE UNMARKED CATACOMBS (2027-05-08-catacombs.sql): the descent's switch, on for everyone inside this test's transaction only */
  await db.query("update public.hr_feature_switches set scope = 'everyone', updated_at = now() where switch_id = 'unmarked_catacombs'");
  /* THE WATCHED MARK (1060-watched-stamp.sql): a viewed ask's note (the engine's own call), then half an hour with no ask, so the
     section names it as a return's first read would */
  await H.one(db, 'select public.hr_hunt_watch_note($1::uuid, 0)', [H.UIDS[0]]);
  await db.query(`update public.hunt_watch set at = at - interval '30 minutes', mark = jsonb_set(mark, '{at}', to_jsonb((mark->>'at')::bigint - 1800000))
                   where user_id = $1 and slot = 0`, [H.UIDS[0]]);
  const exec = H.makeExec(db);
  const at = h.from + 6 * 60000 + 60000;
  const v = await M.HS.settleHunt({ exec, user: H.UIDS[0], slot: 0, mode: 'settle', bucket: null, project: true,
    grounds: H.groundsOf(M), atMs: at, minWindowMs: 0 });
  return { v, h, poses, took };
}

/* The engine's `sheet` verb module from `root` (the edge mutants load a mutated copy). */
const loadSheet = (root) => import(pathToFileURL(join(root, FN, 'character-sheet.js')).href);

async function check(db, M, H, R, SH) {
  const problems = [];
  await H.inTx(db, async () => {
    const { v, poses, took } = await realBody(db, M, H);
    const own = took.find((x) => x.user_id === H.UIDS[0]), says = v && v.body && v.body.hunt && v.body.hunt.session && v.body.hunt.session.tally;
    if (!took.some((x) => x.n > 0) || !own || !says || says.taken < own.n) problems.push({ sec: 'hunt', msg: 'the damage taken reads ' + JSON.stringify([says && says.taken, took]) });
    if (!v || v.status !== 200 || !v.body || v.body.ok !== true || v.body.settled !== true) {
      problems.push({ sec: 'CONTROL', msg: 'the player-door settle answered ' + JSON.stringify(v && { status: v.status, reason: v.reason, body: v.body && { ok: v.body.ok, settled: v.body.settled, error: v.body.error } }) });
      return;
    }
    const body = v.body;
    const cs = new R.CSN.CharacterSession({ slot: 0, uid: H.UIDS[0], server: {}, now: () => 1e6 });
    if (!cs._take(body, 'settle')) { problems.push({ sec: 'CONTROL', msg: 'the client refused the envelope: ' + cs.lastVerdict }); return; }
    problems.push(...contract(R, cs, body, cs.timeline));
    /* A death the server keeps (the hunt's one, the core rebuild), then the Character window's ONE ask through the player door. */
    await db.query(`insert into public.hunt_session_events (session_id, user_id, slot, type, at, data)
                    select h.id, h.user_id, h.slot, 'death', h.settled_to, '{"monster": "rat", "xp": 5, "xp_lost": {"level": 5, "melee": 3}}'::jsonb
                      from public.hunt_sessions h where h.user_id = $1 and h.slot = 0 order by h.entered_at desc limit 1`, [H.UIDS[0]]);
    const sv = await SH.runSheet({ exec: H.makeExec(db), user: H.UIDS[0], slot: 0, bucket: 'accrue' });
    if (!sv || sv.status !== 200 || !sv.body || sv.body.ok !== true || !cs._take(sv.body, 'sheet')) {
      problems.push({ sec: 'character_sheet', msg: 'the sheet verb answered ' + JSON.stringify(sv && { status: sv.status, error: sv.body && sv.body.error }) + ' / ' + cs.lastVerdict });
    } else problems.push(...sheetContract(R, cs, sv.body));
    /* Across the run, some pose holds a monster, named by kind, read by huntOf as a monster. */
    const mons = poses.flatMap((hs) => { const u = R.HS.huntOf({ read: (k) => (k === 'hunt' ? hs : undefined) }); return u ? Array.from(u.units.values()).filter((x) => x.side === 'monster') : []; });
    if (!mons.length || !mons.every((x) => x.kind && R.M.MONSTERS[x.kind])) problems.push({ sec: 'hunt', msg: 'no pose over six minutes shows a monster huntOf can name: ' + JSON.stringify(mons.slice(0, 3)) });
    /* last, in the same transaction: a mutant's body is in it */
    problems.push(...await jobsContract(db, M, R, H));
    for (const k of Object.keys(PENDING)) if (body[k] !== undefined) problems.push({ sec: 'PENDING', msg: k + ' is now projected by the server: move it to CONTRACT' });
  });
  const reads = clientReadKeys(H.ROOT);
  for (const k of reads) if (!CONTRACT_KEYS.includes(k) && !Object.prototype.hasOwnProperty.call(PENDING, k)) {
    problems.push({ sec: 'COVERAGE', msg: 'a client reader reads `' + k + '`, which has no contract here and no PENDING owner' });
  }
  if (reads.size < 10) problems.push({ sec: 'COVERAGE', msg: 'only ' + reads.size + ' reader keys were found in src/ — the scan is blind' });
  return problems;
}

/* THE JOBS LIST AND A JOB, READ BY THE CLIENT'S OWN READERS (1073 section 4b, 1079 lights it): a hero in town asks hr_trade_job_quotes and the
   rows job-quotes.js draws are the server's, refusal and all; it starts the list's own quote, the next envelope's job is the one openJobOf reads;
   the sweep collects it and the next read's last job is its result. */
async function jobsContract(db, M, R, H) {
  const out = [];
  const need = (cond, msg) => { if (!cond) out.push({ sec: 'trade_jobs', msg }); };
  const uid = H.UIDS[3];
  if (!(await H.one(db, "select to_regprocedure('public.hr_trade_job_quotes(integer)') is not null"))) return [{ sec: 'trade_jobs', msg: 'the chain has no hr_trade_job_quotes: the Jobs list reads nothing' }];
  /* the hero holds one Cook Shrimp set, counted as the catalogue counts it (TRADE_LEVERS.perInput, jobRecipes), so its quote opens */
  const cook = R.TC.jobRecipes().find((r) => r.id === 'meal_b0');
  if (!cook) return [{ sec: 'trade_jobs', msg: 'the catalogue has no Cook Shrimp (meal_b0)' }];
  await H.character(db, M, uid, { inv: { ...cook.inputs } });
  const as = async (q, p) => { await db.query('reset role'); await db.query("select set_config('request.jwt.claim.sub', $1, true)", [uid]); return H.one(db, q, p || []); };
  await as("select public.hr_character_name_set(0, 'Jobber', gen_random_uuid())");
  const calls = [];
  const server = { rpc: async (name, args) => { calls.push(name); const k = Object.keys(args);
    const r = await as('select public.' + name + '(' + k.map((x, i) => x + ' => $' + (i + 1)).join(', ') + ')', k.map((x) => args[x])); return { ok: true, status: 200, body: r }; } };
  let clock = 1e6;
  const cs = new R.CSN.CharacterSession({ slot: 0, uid, server, now: () => (clock += 6000) });
  const take = async () => cs._take(await as('select public.hr_load(0)'), 'load');
  const read = async () => { R.JQ.askJobQuotes({ server }, cs, true); for (let i = 0; i < 40; i++) await new Promise((ok) => setTimeout(ok, 5)); return R.JQ.jobListOf(cs); };
  if (!(await take())) { need(false, 'the client refused the town hero: ' + cs.lastVerdict); return out; }
  const raw = await as('select public.hr_trade_job_quotes(0)');
  const list = await read();
  need(raw && raw.ok === true && raw.recipes.length >= 100, 'hr_trade_job_quotes answered ' + JSON.stringify(raw).slice(0, 200));
  /* the page leaves out the jobs nobody can start (src/session/open-jobs.js: the Masterwork ones, 2026-12-27), and no other */
  const shown = raw.recipes.filter((r) => !isShutKind(r.kind));
  need(!list.loading && !list.off && list.rows.length === shown.length && shown.length > 100, 'the Jobs list reads ' + JSON.stringify({ loading: list.loading, off: list.off, why: list.why, rows: list.rows.length, raw: raw.recipes.length }));
  const bad = list.rows.filter((r) => { const x = raw.recipes.find((y) => y.id === r.id); return !x || r.face !== x.face || r.trade !== x.trade || r.rLevel !== x.r_level || (!x.inputs || typeof x.inputs !== 'object' || JSON.stringify(Object.entries(r.inputs).sort()) !== JSON.stringify(Object.entries(x.inputs).sort()))
    || !r.quote || r.quote.ok !== x.quote.ok || (x.quote.ok ? r.quote.count !== x.quote.count || r.quote.fee !== x.quote.fee || !(r.quote.lenMs > 0) : r.quote.error !== x.quote.error); });
  need(!bad.length, bad.length + ' rows are not the server\'s, first ' + JSON.stringify([bad[0], bad[0] && raw.recipes.find((y) => y.id === bad[0].id)]).slice(0, 400));
  const kinds = new Set(list.rows.filter((r) => r.quote && !r.quote.ok).map((r) => r.quote.error));
  need(list.rows.some((r) => r.quote.ok) && ['rung_locked', 'band_locked', 'short_inputs'].every((k) => kinds.has(k)), 'the list holds no open job, or not every way one is shut: ' + [...kinds].join());
  const meal = list.rows.find((r) => r.id === 'meal_b0');
  need(meal && meal.quote.ok && meal.quote.fee === 0 && meal.quote.work, 'Cook Shrimp, with Workstations on (2370), reads ' + JSON.stringify(meal));
  if (out.length) return out;
  const went = await R.TI.startTradeJob({ server }, cs, meal.id, meal.quote.count, meal.quote.fee);
  const job = R.TJ.openJobOf(cs);
  need(went.ok && job && job.recipe === 'meal_b0' && job.count === meal.quote.count && job.fee === meal.quote.fee && job.endsAt > job.startedAt && typeof job.name === 'string', 'a started job reads ' + JSON.stringify([went.ok, went.error, job]));
  if (!job) return out;
  await db.query("update public.trade_jobs set started_at = started_at - interval '9 hours', ends_at = now() - interval '1 second' where user_id = $1", [uid]);
  await as('select public.hr_trade_jobs_sweep(10, $1::uuid)', [uid]);
  await take();
  need(R.TJ.openJobOf(cs) === null, 'the swept job still reads open');
  const after = R.JQ.askLastJob({ server }, cs, job.id) || (await read()).last;
  need(after && after.id === job.id && after.trade === 'cooking' && after.face === 'cooked_shrimp' && after.plain + after.fine + after.master > 0 && after.xp > 0, 'the last job reads ' + JSON.stringify(after));
  return out;
}

// mutant-anchors: supabase/migrations/3263-friend-joins.sql
/* Each mutant renames ONE server field (or empties it: the inviter's name); the named section must go red. */
const DB_MUTANTS = [
  ['hunt', 'public.hr_hunt_section_view(uuid,integer)', "'session_id', s.id,", "'sessionid', s.id,"],
  ['hunt', 'public.hr_hunt_section_view(uuid,integer)', "'mana_regen', case", "'manaregen', case"],
  ['hunt', 'public.hr_hunt_section_view(uuid,integer)', "'hp_max', v_u->((v_uf->>'maxHp')::int))));", "'max_hp', v_u->((v_uf->>'maxHp')::int))));"],
  ['party', 'public.hr_hunt_party_view(uuid,integer)', "'hp_max', case when", "'max_hp', case when"],
  ['party', 'public.hr_hunt_party_view(uuid,integer)', "'self_seat', v_sseat,", "'me', v_sseat,"],
  ['stamina', 'public.hr_stamina_view(uuid,integer)', "'max_ms'", "'maxms'"],
  /* (food_pct / drink_pct are no reader's since the eat-at / drink-at options retired: the discipline is) */
  ['hunt_settings', 'public.hr_hunt_settings_view(uuid,integer)', "'discipline', v_disc,", "'disc', v_disc,"],
  ['hunt_settings', 'public.hr_hunt_settings_view(uuid,integer)', "'slots', v_slots,", "'slot_list', v_slots,"],
  ['hunt_target_kind', 'public.hr_hunt_target_kind_view(uuid,integer)', "'picks', coalesce(", "'pick', coalesce("],
  ['boss_halls', 'public.hr_boss_halls_view(uuid,integer)', "'taken', v_taken,", "'took', v_taken,"],
  ['boss_halls', 'public.hr_boss_halls_view(uuid,integer)', "'left', v_left));", "'remaining', v_left));"],
  ['entry_gates', 'public.hr_entry_gates_view(uuid,integer)', "v_tower := jsonb_build_object('need', v_need,", "v_tower := jsonb_build_object('needs', v_need,"],
  ['entry_gates', 'public.hr_entry_gates_view(uuid,integer)', "'need', c.wins, 'have', v_have,", "'need', c.wins, 'count', v_have,"],
  /* (1130-lever-sweep.sql: the switch reads the leader's pick) */
  ['party', 'public.hr_hunt_party_view(uuid,integer)', "'leave_together', public.hr_party_leave_together_pick(", "'leave_togther', public.hr_party_leave_together_pick("],
  ['party', 'public.hr_hunt_party_view(uuid,integer)', "'fall_together', public.hr_party_fall_together_pick(", "'fall_togther', public.hr_party_fall_together_pick("],
  ['hunt_settings', 'public.hr_hunt_settings_view(uuid,integer)', "'gather_share', v_eff->'gather_share',", "'gather', v_eff->'gather_share',"],
  ['hunt_analyzer', 'public.hr_hunt_analyzer_of(uuid,integer,uuid)', "'hunt_ms', floor(", "'huntms', floor("],
  ['hunt_analyzer', 'public.hr_hunt_stats_of(uuid[],numeric,uuid,integer)', "'kills', v_kills", "'kill_count', v_kills"],
  ['premium', 'public.hr_premium_view(uuid,integer)', "'active'", "'is_active'"],
  ['account', 'public.hr_account_view(uuid,integer)', "'max_concurrent'", "'max'"],
  /* (RETIRED 2026-11-21, FB-5, run 44959863591: the 'cost_gold' and 'hero_slot_offer' renames. No client reader is left: account-session.js
     slotOffer went with the slot buy, and no src/ file names either key. 1036-four-starter-slots.sql makes every slot a starter, so the view never
     builds a priced offer for cost_gold to sit in. That the server offers nothing stays guarded where it is the subject: hero-slot-buy.mjs HS-OWN
     reads hero_slot_offer === null strictly, so a renamed key, undefined there, is red: its mutant "the account view renames its slot offer"
     plants exactly this rename.) */
  // lane S2
  ['name', 'public.hr_character_name_view(uuid,integer)', 'select to_jsonb(public.hr_character_name(p_user, p_slot))', 'select to_jsonb(null::text)'],
  ['bag_rules', 'public.hr_bag_rules_view(uuid,integer)', "'loot', coalesce(", "'loot_rules', coalesce("],
  ['shop', 'public.hr_shop_view(uuid,integer)', "'offers', coalesce(", "'offer_list', coalesce("],
  ['hunt_presets', 'public.hr_hunt_presets_view(uuid,integer)', "'action_set', p.action_set,", "'set', p.action_set,"],
  ['role', 'public.hr_role_view(uuid,integer)', "'weapon', w.weapon_type)", "'weapon_type', w.weapon_type)"],
  ['setup_slots', 'public.hr_setup_slots_view(uuid,integer)', "jsonb_build_object('count', v_lim,", "jsonb_build_object('slots', v_lim,"],
  ['titles', 'public.hr_titles_view(uuid,integer)', "'rows', coalesce(jsonb_agg(", "'list', coalesce(jsonb_agg("],
  ['titles', 'public.hr_titles_view(uuid,integer)', "'have', case when t.slayer", "'count', case when t.slayer"],
  ['party_invites', 'public.hr_party_invites_view(uuid,integer)', 'then public.hr_social_name(i.from_user) else public.hr_character_name(i.from_user, i.from_slot) end', 'then null else null end'],
  ['party_notices', 'public.hr_party_notices_view(uuid,integer)', "'who', left(public.hr_character_name(", "'actor', left(public.hr_character_name("],
  ['time_blocks', 'public.hr_time_quote(uuid,integer,text)', "'ceiling_ms', v_ceil, 'block_ms', v_block,", "'ceiling_ms', v_ceil, 'block', v_block,"],
  /* the ONE-Blessing view (1063-level-costs.sql) builds its one-row `tiers` with jsonb_build_array */
  ['blessings', 'public.hr_blessings_view(uuid,integer)', "'tiers', jsonb_build_array(", "'tier_list', jsonb_build_array("],
  ['character_sheet', 'public.hr_character_sheet_view(uuid,integer)', "'slain', (select", "'killed', (select"],
  ['character_sheet', 'public.hr_character_sheet_view(uuid,integer)', "'combat', case when v_fresh", "'sheet', case when v_fresh"],
  ['character_sheet', 'public.hr_character_sheet_inputs(uuid,integer)', "'buffs', coalesce((select", "'buffs', clock_timestamp()::text, 'b', coalesce((select"],
  ['outfit', 'public.hr_outfit_view(uuid,integer)', "'owned', to_jsonb(v_owned)", "'have', to_jsonb(v_owned)"],
  ['death_log', 'public.hr_death_log_view(uuid,integer)', "'monster', nullif(", "'killer', nullif("],
  ['hunt_bests', 'public.hr_hunt_bests_view(uuid,integer)', "jsonb_build_object('xp_h', b.xp_h,", "jsonb_build_object('xph', b.xp_h,"],
  ['hunt_bests', 'public.hr_hunt_bests_view(uuid,integer)', "'prev', b.xp_prev", "'prior', b.xp_prev"],
  ['hunt_bests', 'public.hr_hunt_best_fold(uuid)', 'then b.xp_h else b.xp_prev end', 'then b.xp_prev else b.xp_prev end'],
  ['party', 'public.hr_hunt_party_view(uuid,integer)', "'stamina_ms', case when v_r.user_id = p_user then", "'stamina_ms', case when true then"],
  ['party', 'public.hr_hunt_party_view(uuid,integer)', "'stamina_ms', case when v_r.user_id = p_user then", "'stamina_ms', case when false then"],
  ['hunt', 'public.hr_hunt_view(uuid)', "'taken', coalesce((t.taken->>'total')", "'taken', coalesce((t.taken->>'sum')"],
  ['hunt', 'public.hr_first_kill_note()', 'unnest(t.first_kills || substring(new.key from 17))', 'unnest(t.first_kills)'],
  ['gold_estimate', 'public.hr_gold_estimate_view(uuid,integer)', "jsonb_build_object('cost', public.hr_round_about", "jsonb_build_object('bill', public.hr_round_about"],
  ['hunt_bests', 'public.hr_hunt_bests_view(uuid,integer)', "'min_ms', (extract(", "'minms', (extract("],  ['depot', 'public.hr_depot_view(uuid,integer)', "'cap', public.hr_depot_cap(p_user),", "'capacity', public.hr_depot_cap(p_user),"],
  ['home', 'public.hr_home_view(uuid,integer)', "'rooms', coalesce((select jsonb_agg(", "'room_list', coalesce((select jsonb_agg("],
  ['now', 'public.hr_state_of(uuid,integer)', "'now', now(),", "'stamp', now(),"],
  ['rename', 'public.hr_hero_rename_quote(uuid,integer)', "'full_price', v_full,", "'whole_price', v_full,"],
  ['tally', 'public.hr_tally_section(uuid,integer)', "'per_day', cfg.paid_per_day,", "'perday', cfg.paid_per_day,"],
  ['tally', 'public.hr_tally_count(uuid,integer,uuid,jsonb)', "coalesce((p_meta->'km'->>v_r.monster_id)::bigint, 0)", '0::bigint'],
  /* (lane/cloud-company-flame) the lit `flame` section (1160): a renamed luck reads as none */
  ['flame', 'public.hr_flame_view(uuid,integer)', "'luck_pm', public.hr_flame_luck_pm(v_h),", "'luckpm', public.hr_flame_luck_pm(v_h),"],
  /* lit since the one-town-work cut: the Skills window's trade lines and the Jobs list read the company's trades */
  ['trade_jobs', 'public.hr_trade_jobs_view(uuid,integer)', "'trades', (select coalesce(jsonb_object_agg(t.trade,", "'trade_levels', (select coalesce(jsonb_object_agg(t.trade,"],
  ['skill_inputs', 'public.hr_skill_inputs_view(uuid,integer)', "jsonb_build_object('from', jsonb_build_array('bag', 'storage'))", "jsonb_build_object('sources', jsonb_build_array('bag', 'storage'))"],
  /* lane/r12-company-trades: the Work window's work-day line reads cap_ms and left_ms (src/session/bench-sections.js workDayOf) */
  ['trade_jobs', 'public.hr_trade_jobs_view(uuid,integer)', "'trades', (select coalesce(jsonb_object_agg(t.trade,", "'trade_levels', (select coalesce(jsonb_object_agg(t.trade,"],
  ['trade_jobs', 'public.hr_trade_jobs_view(uuid,integer)', "'ends_at', v_end,", "'end_at', v_end,"],
  ['trade_jobs', 'public.hr_trade_quotes_of(uuid,integer,text)', "'inputs', r.inputs, 'quote',", "'input', r.inputs, 'quote',"],
  ['trade_jobs', 'public.hr_trade_job_quotes(integer)', "'last', (select jsonb_build_object(", "'newest', (select jsonb_build_object("],
  ['work_day', 'public.hr_work_day_view(uuid,integer)', "'left_ms', greatest(0, v_cap - v_t),", "'left', greatest(0, v_cap - v_t),"],
  /* lane/gold-per-hour: the Hunts window's estimate and every recommendation read grounds (src/session/gold-estimate-sections.js) */
  ['gold_estimate', 'public.hr_gold_estimate_view(uuid,integer)', "jsonb_build_object('level', v_lv, 'grounds', v_out)", "jsonb_build_object('level', v_lv, 'ground', v_out)"],
  ['gold_estimate', 'public.hr_gold_estimate_view(uuid,integer)', "jsonb_build_object('open', g.open, 'pay',", "jsonb_build_object('open', g.open, 'pays',"],
  /* lane/d-rivets-learn: a gated bench opens off this key (src/session/bench-sections.js learnedRecipesOf) */
  ['hallmark', 'public.hr_hallmark_view(uuid,integer)', "'per_day', v_limit);", "'perday', v_limit);"],
  ['hall_works', 'public.hr_hall_work_quote(uuid)', "'owned', v_owned, 'count', v_count,", "'have', v_owned, 'count', v_count,"],
  ['features', 'public.hr_features_view(uuid,integer)', 'jsonb_agg(f.switch_id order by f.switch_id)', "jsonb_agg(jsonb_build_object('id', f.switch_id) order by f.switch_id)"],
  /* lane/c-level-from-server: the client reads the Level from the server's block and nowhere else, so each of its fields is contract */
  ['level', 'public.hr_level_block(bigint)', "jsonb_build_object('xp', x, 'level', lv,", "jsonb_build_object('xp', x, 'lv', lv,"],
  ['level', 'public.hr_level_block(bigint)', "'into', x - public.hr_char_xp_for_level(lv),", "'in_to', x - public.hr_char_xp_for_level(lv),"],
  ['level', 'public.hr_state_of(uuid,integer)', "'level', public.hr_level_block(v_st.level_xp),", "'level_block', public.hr_level_block(v_st.level_xp),"],
  /* lane/c-skills-from-server: the skill ledgers draw each field of hr_skill_block and nothing of their own */
  ['skill_levels', 'public.hr_skill_block(text,bigint)', "jsonb_build_object('xp', x, 'level', lv, 'into', x - lo,", "jsonb_build_object('xp', x, 'lv', lv, 'into', x - lo,"],
  ['skill_levels', 'public.hr_skill_block(text,bigint)', "'into', x - lo, 'need',", "'in_to', x - lo, 'need',"],
  ['skill_levels', 'public.hr_skill_block(text,bigint)', "'need', public.hr_skill_xp_for_level(p_skill, lv + 1) - lo);", "'needs', public.hr_skill_xp_for_level(p_skill, lv + 1) - lo);"],
  /* lane/b-live-events-client: the plate and the Hunts lines read each event's window and dial from the section */
  ['notices', 'public.hr_notices_view(uuid,integer)', "'starts', n.starts_at,", "'start', n.starts_at,"],
  ['live_events', 'public.hr_live_events_view(uuid,integer)', "'starts', x.starts,", "'start', x.starts,"],
  ['live_events', 'public.hr_live_events_view(uuid,integer)', "'pm', case when x.sized_by = 'fire' then coalesce(x.lit_pm, v_proj) else x.pm end,", "'permille', case when x.sized_by = 'fire' then coalesce(x.lit_pm, v_proj) else x.pm end,"],
  /* Mossback (1562-world-boss.sql): the panel reads the pool and what is still to be claimed */
  ['world_boss', 'public.hr_world_boss_view(uuid,integer)', "'left', greatest(0, p.size - p.dealt)", "'rest', greatest(0, p.size - p.dealt)"],
  ['world_boss', 'public.hr_world_boss_view(uuid,integer)', "'buff_until', (select", "'buff', (select"],
  /* the clan boss (2785-clan-boss.sql): the tab reads what is left of him and the caches owed */
  ['clan_boss', 'public.hr_clan_boss_view(uuid,integer)', "'left', greatest(0, f.size - f.dealt)", "'rest', greatest(0, f.size - f.dealt)"],
  ['clan_boss', 'public.hr_clan_boss_view(uuid,integer)', "'owed', (select", "'due', (select"],
  /* lane/c-social: the Hearth tab reads the fire's marks and the fuel to the next one; the Friends window reads quiet presence */
  ['hearth_fire', 'public.hr_hearth_fire_view(uuid,integer)', "'fuel', f.fuel, 'goal', f.goal, 'need', v_need,", "'fuel', f.fuel, 'goal', f.goal, 'needed', v_need,"],
  ['presence', 'public.hr_presence_view(uuid,integer)', "select jsonb_build_object('quiet',", "select jsonb_build_object('is_quiet',"],
  ['presence', 'public.hr_presence_view(uuid,integer)', "'whispers', coalesce(", "'who_whispers', coalesce("],
  /* lane/c-combat-training: the Training window prices each hour from the quote and the House the next unlock from the dummy */
  ['training', 'public.hr_training_section(uuid,integer)', "'fee_h', public.hr_training_fee(q.lv),", "'fee', public.hr_training_fee(q.lv),"],
  ['training', 'public.hr_training_section(uuid,integer)', "'ladder', coalesce(to_jsonb(", "'prices', coalesce(to_jsonb("],
  /* lane/b-faction-ui: the Faction tab reads each piece's need and the swap's need */
  ['factions', 'public.hr_faction_view(uuid,integer)', "'need_ms', o.need_ms,", "'need', o.need_ms,"],
  ['factions', 'public.hr_faction_section(uuid,integer)', "jsonb_build_object('swap_need_ms', r.swap_ms,", "jsonb_build_object('swap_ms', r.swap_ms,"],
  /* lane/b-tower-window: the Tower window lists the server's start floors and says each key's chance from the chest's menu */
  ['tower', 'public.hr_tower_section(uuid,integer)', "'checkpoints', to_jsonb(public.hr_mode_checkpoints(m.mode_id, v_rec)),", "'start_floors', to_jsonb(public.hr_mode_checkpoints(m.mode_id, v_rec)),"],
  ['tower', 'public.hr_tower_section(uuid,integer)', "'floor_limit_ms', r.floor_limit_ms,", "'floor_ms', r.floor_limit_ms,"],
  ['tower', 'public.hr_chest_section(uuid,integer)', "'chance_ppm', public.hr_chest_chance_ppm(", "'chance', public.hr_chest_chance_ppm("],
  /* lane/b-catacombs-client: the Catacombs tab lists each wing's own vault doors and steps the doors by the server's rule */
  ['catacomb', 'public.hr_catacomb_section(uuid,integer)', "'checkpoints', to_jsonb(public.hr_mode_checkpoints(m.mode_id, public.hr_run_record(p_user, p_slot, r.hunt_id))),", "'doors', to_jsonb(public.hr_mode_checkpoints(m.mode_id, public.hr_run_record(p_user, p_slot, r.hunt_id))),"],
  ['catacomb', 'public.hr_catacomb_section(uuid,integer)', "'door_every', w0.landing_every,", "'landing_every', w0.landing_every,"],
  /* lane/c-hunt-itinerary: the hunt page's control and the analyzer's line read the grace and the running hunt's own choice */
  ['hunt_after', 'public.hr_hunt_after_section(uuid,integer)', "'grace_s', v_grace,", "'grace', v_grace,"],
  /* claude/project-thread-13w51h: the new Work screen's "Train after this job" reads the hero's skill */
  ['job_then', 'public.hr_job_then_section(uuid,integer)', "return jsonb_build_object('train', v_skill, 'last', v_last);", "return jsonb_build_object('skill', v_skill, 'last', v_last);"],
  ['company', 'public.hr_company_view(uuid,integer)', "'wear_upgrades', coalesce(", "'wear', coalesce("],
  ['company', 'public.hr_company_view(uuid,integer)', "'keep_going', coalesce(", "'keep', coalesce("],
  /* lane/k9778z-leave: a Join or Invite from a hunt reads its plan from the hero's envelope */
  ['leave_then', 'public.hr_leave_then_view(uuid,integer)', "  select jsonb_build_object('plan', (", "  select jsonb_build_object('plans', ("],
  /* lane/v0312-wardrobe: the Shop's Wardrobe reads the account's balance and the store's looks (a missing `open` reads closed: fails safe) */
  ['crowns', 'public.hr_crowns_view(uuid,integer)', "    'store', coalesce((select jsonb_agg(", "    'offers', coalesce((select jsonb_agg("],
  ['crowns', 'public.hr_crowns_view(uuid,integer)', "    'balance', coalesce(v_b.balance, 0),", "    'crowns', coalesce(v_b.balance, 0),"],
  /* lane/c-recruits: the recruit pane, the Needs you row and the coach read whether the press is ready and the recruits' slots */
  ['recruits', 'public.hr_recruit_offer(uuid)', "    'ready', v_lv >= r.at_level,", "    'is_ready', v_lv >= r.at_level,"],
  ['recruits', 'public.hr_recruit_offer(uuid)', "    'slots', to_jsonb(v_free[1:v_need]),", "    'free', to_jsonb(v_free[1:v_need]),"],
  ['hunt_after', 'public.hr_hunt_after_section(uuid,integer)', "'job', public.hr_hunt_after_job(p_user, p_slot), 'now', v_now,", "'job', public.hr_hunt_after_job(p_user, p_slot), 'running', v_now,"],
  /* lane/watched-stamp: the away card judges a return from the mark's session and its Level XP */
  ['watched', 'public.hr_hunt_watch_note(uuid,integer)', "  v_m := jsonb_build_object('s', v_s.id,", "  v_m := jsonb_build_object('session', v_s.id,"],
  ['watched', 'public.hr_hunt_watch_note(uuid,integer)', "                            'xp', v_xp, 'lv', public.hr_char_level(v_xp))", "                            'level_xp', v_xp, 'lv', public.hr_char_level(v_xp))"],
  /* lane/imbue-live: the Imbue press reads the band lock, and the section goes dark when the switch does */
  ['imbues', 'public.hr_imbues_view(uuid,integer)', "    'wearable', (select", "    'wears', (select"],
  ['imbues', 'public.hr_imbues_view(uuid,integer)', "if not public.hr_flag_on('imbuements') then return null; end if;", "if true then return null; end if;"],
];
const EDGE_MUTANTS = [
  ['hunt_track', 'src/core/hunt-track.js', '    hunt_track: pb.steps.map(', '    track: pb.steps.map('],
  ['hunt_server_now_ms', 'src/core/hunt-track.js', '    hunt_server_now_ms: Math.floor(', '    server_now_ms: Math.floor('],
  ['character_sheet', join(FN, 'character-sheet.js'), '    damage: blow.ground,', '    dmg: blow.ground,'],
  ['character_sheet', join(FN, 'character-sheet.js'), '    damage_halls: blow.hall,', '    damage_hall: blow.hall,'],
];

async function main() {
  const { bootReplay } = await import('./schema-replay.mjs');
  const { HARNESS: H } = await import('./hunt-sessions-settle.mjs');
  let db;
  try { ({ db } = await bootReplay()); } catch (e) { console.error('✗ the chain would not replay: ' + String(e.message).slice(0, 400)); process.exit(1); }
  await H.pinDice(db);
  const R = await readers(H.ROOT);
  const M = await H.loadEdge(H.ROOT);
  const SH = await loadSheet(H.ROOT);
  if (!MUTATE) {
    const p = await check(db, M, H, R, SH);
    for (const x of p) console.error('✗ ' + x.sec + ': ' + x.msg);
    if (p.length) { console.log('envelope-contract: ' + p.length + ' problem(s)'); process.exit(1); }
    console.log('envelope-contract: green — ' + CONTRACT_KEYS.length + ' keys read by the client from the real settle body ('
      + CONTRACT_KEYS.join(', ') + '); ' + Object.keys(PENDING).length + ' pending (' + Object.keys(PENDING).join(', ') + ')');
    process.exit(0);
  }
  let bad = 0;
  const control = await check(db, M, H, R, SH);
  if (control.length) { console.error('✗ CONTROL red, no mutant proves anything: ' + control.map((x) => x.sec + ' ' + x.msg).join(' | ')); process.exit(1); }
  for (const [sec, fn, find, repl] of DB_MUTANTS) {
    const def = String(await H.one(db, 'select pg_get_functiondef($1::regprocedure)', [fn])).split(String.fromCharCode(13)).join('');
    if (!def.includes(find)) { console.error('✗ ' + sec + ' mutant anchor not in ' + fn + ': ' + find); bad++; continue; }
    await db.query('begin');
    try {
      await db.exec(def.replace(find, repl));
      await db.query('savepoint m');
      const p = await check(db, M, H, R, SH);
      if (p.some((x) => x.sec === sec)) console.log('✓ ' + sec + ' goes red on: ' + fn + ' ' + find.trim() + ' -> ' + repl.trim());
      else { console.error('✗ ' + sec + ' MISSED: ' + fn + ' ' + find.trim() + ' -> ' + repl.trim() + (p.length ? ' (other reds: ' + p.map((x) => x.sec).join(',') + ')' : '')); bad++; }
    } finally { await db.query('rollback'); }
  }
  for (const [sec, file, find, repl] of EDGE_MUTANTS) {
    const dir = mkdtempSync(join(tmpdir(), 'hr-env-'));
    try {
      for (const d of ['src/core', 'src/data', FN]) cpSync(join(H.ROOT, d), join(dir, d), { recursive: true });
      cpSync(join(H.ROOT, 'src/build-info.js'), join(dir, 'src/build-info.js'));
      const p0 = join(dir, file);
      const src = readFileSync(p0, 'utf8').replace(/\r\n/g, '\n');
      if (!src.includes(find)) { console.error('✗ ' + sec + ' edge mutant anchor not in ' + file); bad++; continue; }
      writeFileSync(p0, src.replace(find, repl));
      const Mm = await H.loadEdge(dir);
      const p = await check(db, Mm, H, R, await loadSheet(dir));
      if (p.some((x) => x.sec === sec)) console.log('✓ ' + sec + ' goes red on: ' + file + ' ' + find.trim() + ' -> ' + repl.trim());
      else { console.error('✗ ' + sec + ' MISSED: ' + file + ' ' + find.trim()); bad++; }
    } finally { rmSync(dir, { recursive: true, force: true }); }
  }
  /* COVERAGE: a reader key with no contract is caught. */
  {
    const dir = mkdtempSync(join(tmpdir(), 'hr-env-src-'));
    try {
      cpSync(join(H.ROOT, 'src'), join(dir, 'src'), { recursive: true, filter: (s) => !/\.(png|webp|jpg|ogg|mp3)$/.test(s) });
      writeFileSync(join(dir, 'src', 'session', 'zz-planted.js'), "export const f = (cs) => cs.read('brand_new_section');\n");
      if (clientReadKeys(dir).has('brand_new_section')) console.log('✓ COVERAGE sees a planted reader key');
      else { console.error('✗ COVERAGE MISSED a planted reader key'); bad++; }
    } finally { rmSync(dir, { recursive: true, force: true }); }
  }
  const total = DB_MUTANTS.length + EDGE_MUTANTS.length + 1;
  console.log(bad ? 'envelope-contract --mutate: ' + bad + ' of ' + total + ' MISSED' : 'envelope-contract --mutate: all ' + total + ' mutants killed');
  process.exit(bad ? 1 : 0);
}

if (isMain(import.meta.url)) main();
