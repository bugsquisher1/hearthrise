#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/needs-you.mjs — "NEEDS YOU" ON THE RETURN CARD: AT MOST THREE DECISIONS, RANKED, ONE ROW A KIND (designer D-2 section 2.3; lane/c-company FB-6).
//   src/shell/needs-you.js (the card's ranking and block), src/shell/needs-you/*.js (the line providers), src/data/hunt-after.js NEEDS_YOU.
//
//   node tests/needs-you.mjs            the guard (pure Node: the real modules over the alpha envelope, no browser, no database)
//   node tests/needs-you.mjs --mutate   every planted defect must turn its arm red
//
// mutant-anchors: src/shell/needs-you.js src/shell/needs-you/outgrown.js src/session/danger-sections.js src/shell/needs-you/gear-choice.js src/shell/hunt-upgrades.js src/shell/needs-you/death.js src/shell/needs-you/near-death.js src/data/hunt-after.js src/shell/needs-you/recruits.js src/shell/needs-you/cannot-start.js src/shell/needs-you/under-level.js
// ci-step: client-guards | Needs you on the return card - three at most, ranked, one row a kind, providers by kind
// ci-run: node tests/needs-you.mjs
// ci-run: node tools/mutant-gate.mjs node tests/needs-you.mjs --mutate
//
//   NY-DATA    NEEDS_YOU is valid (bands in order, no kind twice), NEEDS_SHOWN is 3, and the rest plan's ending rows are valid (D-11: no
//              ending runs a hunt); every provider's kind is a NEEDS_YOU row and no two providers share one
//   NY-RANK    rows from every kind, scrambled, with a kind twice, a kind the data does not list and a row with no words: three show, in the
//              data's order, one a kind (the provider's first), and "{n} more" counts the rest
//   NY-NEAR    the hunt report's Near death (FB-7, GR-66) is a row last in the costs band: the lowest fall named first, in the house's
//              voice for its blow, "Change the plan"; a Close hunt, a death and a running hunt are none; three close calls are Near death
//   NY-REGEAR  a hero OUT HUNTING with better gear the hunt lets on: "Equip upgrades", which never leaves (played 2026-12-23), a Rare too; a
//              piece the hunt's rules refuse is named and going out for it is the second press, "Equip upgrades and go back in", said to cost
//              Depth only when it does; never for a boss room (rule 9) or a hero on its way home; a hero in town waiting on a choice goes first
//   NY-EQUIP   that press: one hr_hunt_equip a hero and nothing else, the account's one Rare to one of them; a refusal stops only its hero
//   NY-HEROES  the real providers over four heroes' envelopes (one outgrown, one died with no Blessing on, one with better gear in its bag,
//              one the server's plan refuses for a full bag): the card shows outgrown, cannot start, death, in that order, and one more;
//              with the company's "Wear upgrades" line on, plain gear is not a decision and the count drops
//   NY-BLESS   the death row's Blessing is that death's own server row (QA pass 11 B: "No Blessing active" for a death whose popup said 135,905
//              saved): saved and used up, none active, or nothing said, on the Needs you row, the popup's words and the hunt report alike
//   NY-GOLD    a gold_out end is "{Name} keeps N gp in reserve and won't spend it", N the server's reserve, never "out of gold" (QA pass 6)
//   NY-TOP    a hero held at a Danger-scale ground's band top has outgrown it, "Go to" the next open scale ground; a step under is none
//   NY-UNDER  a hero FAR_UNDER_LEVELS or more under the floor of the ground it hunts (Tyler 2026-12-18: a safe, quiet, poorly paid hunt):
//              "{Name}: {n} Levels under {ground}", the furthest under first, "Go to" the advice when it is a lower ground; 9 under is none
//   NY-RECRUITS the account's one hero with the server's recruit press ready: "3 recruits ready · Join {Name} at Level 5" with
//              Recruit (opens All characters); a press not ready, or no offer, is no row (Tyler RD-Q6 a, 1053-recruits.sql)
// Exit: 0 green · 1 red · 2 harness.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, mkdtempSync, rmSync, writeFileSync, cpSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isMain } from './_is-main.mjs';
import { harnessFail, verdict } from './_mutant-verdict.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const FIXTURE = JSON.parse(readFileSync(join(ROOT, 'tests/fixtures/alpha-envelope.json'), 'utf8'));
const clone = (o) => JSON.parse(JSON.stringify(o));

/* a Trait sized on the fixture hero's own seat */
const RARE_TRAIT = 'short_drop';

async function load(root) {
  const u = (p) => pathToFileURL(join(root, p)).href;
  return { N: await import(u('src/shell/needs-you.js')), P: await import(u('src/shell/needs-you/providers.js')), D: await import(u('src/data/hunt-after.js')), TU: await import(u('src/session/tutorial-sections.js')),
    CS: await import(u('src/session/character-sections.js')), DP: await import(u('src/shell/death-popup.js')), HR: await import(u('src/hunt-view/hunt-report.js')),
    RS: await import(u('src/session/report-sections.js')), W: await import(u('src/shell/hunt-report.js')), U: await import(u('src/shell/hunt-upgrades.js')) };
}

/* A hero as the session reads it: the alpha envelope with its hunt ended for `reason`, its name, and any extra sections. */
function hero(slot, name, reason, extra = {}) {
  const env = clone(FIXTURE);
  env.name = name;
  env.hunt = Object.assign({}, env.hunt, { ended: true, session: Object.assign({}, env.hunt.session || {}, { end_reason: reason, ended_at: '2026-11-21T10:00:00Z' }) });
  Object.assign(env, extra);
  return { slot, status: 'open', read: (k) => env[k] };
}

const ARMS = {
  'NY-DATA': async (X) => {
    const out = [];
    const probs = [...X.D.validateNeeds(), ...X.D.validateRest()];
    if (probs.length) out.push('the rows have problems: ' + probs.join('; '));
    if (X.D.NEEDS_SHOWN !== 3) out.push('NEEDS_SHOWN is ' + X.D.NEEDS_SHOWN + ', D-2 shows three');
    const kinds = X.P.PROVIDERS.map((p) => p.kind);
    const data = X.D.NEEDS_YOU.map((r) => r.kind);
    for (const k of kinds) if (!data.includes(k)) out.push('a provider supplies ' + k + ', which no NEEDS_YOU row lists');
    if (new Set(kinds).size !== kinds.length) out.push('two providers supply one kind: ' + kinds.join(', '));
    /* D-11: no ending runs a hunt, said as its own refusal (the unknown-kind refusal alone would let a `hunt` kind in once REST_RUNS listed it) */
    if (!X.D.validateRest([...X.D.REST_ENDINGS, { id: 'again', runs: 'hunt' }]).includes('again: an ending may not start a hunt')) out.push('an ending that runs a hunt is not refused by name');
    return out;
  },

  'NY-RANK': async (X) => {
    const out = [];
    const rows = [
      { kind: 'ground_opened', text: 'A ground opened.' },
      { kind: 'death', text: 'Wren died.' },
      { kind: 'gear_choice', text: 'Better gear is waiting for 2 heroes.' },
      { kind: 'death', text: 'Bryn died too.' },
      { kind: 'cannot_start', text: '' },
      { kind: 'no_such_kind', text: 'Not a row.' },
      { kind: 'outgrown', text: 'Tess has outgrown Mill Cellar.' },
      { kind: 'tier_offer', text: 'That hunt was Safe.' },
    ];
    const r = X.N.rankNeeds(rows);
    const got = r.shown.map((x) => x.kind + ':' + x.text);
    if (JSON.stringify(got) !== JSON.stringify(['outgrown:Tess has outgrown Mill Cellar.', 'death:Wren died.', 'gear_choice:Better gear is waiting for 2 heroes.'])) out.push('three shown read ' + JSON.stringify(got));
    if (r.more !== 2) out.push('"more" counts ' + r.more + ', want 2 (tier_offer, ground_opened)');
    const few = X.N.rankNeeds([{ kind: 'can_build', text: 'You can build.' }]);
    if (few.shown.length !== 1 || few.more !== 0) out.push('one row reads ' + JSON.stringify(few));
    if (X.N.rankNeeds(null).shown.length !== 0) out.push('no rows shows a row');
    return out;
  },

  'NY-HEROES': async (X) => {
    const out = [];
    const tiers = [1, 2, 3].map((tier) => ({ tier, permille: 250, price: 100, held: false }));
    const peers = [
      hero(0, 'Tess', 'outgrown'),
      hero(1, 'Wren', 'died', { blessings: { tiers, permille: 0 },
        death_log: [{ id: 7, at: '2026-11-21T09:00:00Z', hunt: 'mill_cellar', session: FIXTURE.hunt.session_id, monster: 'rat', xp: 4200, xp_lost: { level: 4200 }, saved: null }] }),
      hero(2, 'Bryn', 'stamina', { equipment: {}, inventory: Object.assign({}, FIXTURE.inventory, { bronze_helm: 1 }) }),
      hero(3, 'Dorn', 'stamina'),
    ];
    const plan = { heroes: [{ slot: 3, state: 'no', why: 'bag_full', name: 'Dorn' }] };
    const off = X.N.rankNeeds(X.N.needsRowsOf({ peers: () => peers, plan, wearOn: false }));
    const kinds = off.shown.map((r) => r.kind);
    if (JSON.stringify(kinds) !== '["outgrown","cannot_start","death"]' || off.more !== 1) out.push('with the line off the card reads ' + JSON.stringify(off));
    const say = Object.fromEntries(off.shown.map((r) => [r.kind, r.text]));
    if (say.outgrown !== 'Tess outgrew Mill Cellar.') out.push('the outgrown row reads ' + JSON.stringify(say.outgrown));
    if (say.cannot_start !== 'Dorn\'s bag and Storage are full.') out.push('the cannot start row reads ' + JSON.stringify(say.cannot_start));
    /* a full bag's press opens the Inventory, a full Storage's the Storage window: Hunt prep empties neither */
    const full = (why) => { const r = X.N.needsRowsOf({ peers: () => peers, plan: { heroes: [{ slot: 3, state: 'no', why, name: 'Dorn' }] }, wearOn: false }).find((x) => x.kind === 'cannot_start'); return r && [r.text, r.label, r.go, r.slot].join('|'); };
    if (full('bag_full') !== 'Dorn\'s bag and Storage are full.|Empty Bag|bag|3') out.push('a full bag reads ' + full('bag_full'));
    if (full('storage_full') !== 'Storage is full, so Dorn can\'t deposit.|Open Storage|storage|3') out.push('a full Storage reads ' + full('storage_full'));
    if (say.death !== 'Wren died and lost 4,200 Level XP. No Blessing was active.') out.push('the death row reads ' + JSON.stringify(say.death));
    if (off.shown.some((r) => /[;—–]/.test(r.text))) out.push('a row has a semicolon or a dash');
    const all = X.N.needsRowsOf({ peers: () => peers, plan, wearOn: false });
    const gear = all.find((r) => r.kind === 'gear_choice');
    if (!gear || !/^\d+ (hero has better gear in the bag|heroes have better gear in their bags)\.$/.test(gear.text)) out.push('the gear row reads ' + JSON.stringify(gear));
    /* with the company's line on, plain gear goes on at the next Start by itself: no decision */
    const on = X.N.rankNeeds(X.N.needsRowsOf({ peers: () => peers.map((p) => (p.slot === 2 ? p : p)), plan, wearOn: true }));
    const onGear = X.N.needsRowsOf({ peers: () => [peers[2]], plan: null, wearOn: true }).find((r) => r.kind === 'gear_choice');
    if (onGear) out.push('with the line on, plain gear is still a decision: ' + JSON.stringify(onGear));
    if (on.more > off.more) out.push('the line on made more rows: ' + JSON.stringify(on));
    /* QA pass 6: a death already seen (the residue's died:<session>) is no longer a row */
    const seenWren = Object.assign({}, peers[1], { record: { residue: { alerts: { seen: ['died:' + FIXTURE.hunt.session_id] } } } });
    if (X.N.needsRowsOf({ peers: () => [seenWren], plan: null, wearOn: false }).some((r) => r.kind === 'death')) out.push('a seen death still nags');
    return out;
  },
};

/* NY-GOLD (QA pass 6: "Brannick: out of gold" over a purse of 20,000 with 100,000 to keep): a hunt that ended gold_out is the hero's gold
   reserve reached, named from the server's reserve (hunt_settings.gold_floor), and the plain words before the settings have come; the
   other ran-out ends keep their own words. Its press is still "Change the plan" ("Change Gold Reserve" opens Hunt Preparation, whose Party Settings hold it). */
ARMS['NY-GOLD'] = async (X) => {
  const out = [];
  const rowOf = (p) => X.N.needsRowsOf({ peers: () => [p], plan: null, wearOn: false }).find((r) => r.kind === 'cannot_start') || null;
  const keep = (floor) => ({ hunt_settings: Object.assign({}, FIXTURE.hunt_settings, { gold_floor: floor }) });
  const kept = rowOf(hero(0, 'Brannick', 'gold_out', keep(100000)));
  if (!kept || kept.text !== 'Brannick reached the Gold Reserve of 100,000 gp.' || kept.go !== 'reserve' || kept.label !== 'Change Gold Reserve') out.push('a gold_out end reads ' + JSON.stringify(kept));
  const plain = rowOf(hero(0, 'Brannick', 'gold_out', { hunt_settings: null }));
  if (!plain || plain.text !== 'Brannick reached the Gold Reserve.') out.push('a gold_out end before the settings came reads ' + JSON.stringify(plain));
  /* the yard bills no reserve (Tyler 2026-12-20: "gold reserve reached (300 gp)" over 1,038 gp and a 1,500 gp hour): its own words and door */
  const yard = hero(0, 'Brannick', 'gold_out', keep(300)), read = yard.read;
  yard.read = (k) => (k === 'hunt' ? Object.assign({}, read('hunt'), { hunt_id: 'training_yard_melee' }) : read(k));
  const trained = rowOf(yard);
  if (!trained || trained.text !== 'Brannick: Training ended (no gold for the next hour)' || trained.go !== 'train' || trained.label !== 'Train Again') out.push('a yard out of gold reads ' + JSON.stringify(trained));
  const food = rowOf(hero(0, 'Brannick', 'heals_out', keep(100000)));
  if (!food || food.text !== 'Brannick ran out of food.') out.push('a heals_out end reads ' + JSON.stringify(food));
  return out;
};

/* NY-QA7 (QA pass 7): a gold_out row names the reserve the hunt ENDED at (its recorded card's), never the setting now; a ran-out or near
   death row read on an away card (alerts.seen endread:<session>) is gone on the next return; a Tower spit-out is no death row. */
ARMS['NY-QA7'] = async (X) => {
  const out = [];
  const sid = FIXTURE.hunt.session_id;
  const rowOf = (p, kind) => X.N.needsRowsOf({ peers: () => [p], plan: null, wearOn: false }).find((r) => r.kind === kind) || null;
  const withRes = (p, residue) => Object.assign({}, p, { record: { residue } });
  const now300 = hero(0, 'Brannick', 'gold_out', { hunt_settings: Object.assign({}, FIXTURE.hunt_settings, { gold_floor: 300 }) });
  const ended = rowOf(withRes(now300, { huntSummaries: [{ id: sid, floor: 99999 }] }), 'cannot_start');
  if (!ended || ended.text !== 'Brannick reached the Gold Reserve of 99,999 gp.') out.push('the reserve row reads the setting now: ' + JSON.stringify(ended && ended.text));
  if (rowOf(withRes(now300, { alerts: { seen: ['endread:' + sid] } }), 'cannot_start')) out.push('a ran-out row read on the away card came back');
  const tiers = [1, 2, 3].map((tier) => ({ tier, permille: 250, price: 100, held: false }));
  const spat = hero(1, 'Wren', 'died', { blessings: { tiers, permille: 0 },
    death_log: [{ id: 8, at: '2026-11-21T09:00:00Z', hunt: 'the_burning_tower', session: sid, monster: 'rat', xp: 0, xp_lost: { level: 0 } }] });
  spat.read = ((r) => (k) => (k === 'hunt' ? Object.assign({}, r('hunt'), { hunt_id: 'the_burning_tower' }) : r(k)))(spat.read);
  if (rowOf(spat, 'death')) out.push('a Tower spit-out is a death row');
  /* ...nor a death on record for the coach ("Next: Bless before Bold" on the Tower's end card) */
  const tf = X.TU.tutorialFactsOf(spat);
  if (!tf || tf.death !== null) out.push('a Tower spit-out is a death on record: ' + JSON.stringify(tf && tf.death));
  return out;
};

/* NY-NEAR (lane/c-hunt-report FB-7, GR-66): the hunt report's Near death is a decision row, kind `near_death`, last in its band (after
   gear_choice): the hero whose last hunt fell lowest is named, in the house's voice for its blow, with "Change the plan" (Hunt prep). A Close
   hunt, a hero who died (its own row) and a hero still hunting are none; three close calls make Near death without a deep fall. */
ARMS['NY-NEAR'] = async (X) => {
  const out = [];
  const withReport = (slot, name, reason, report, ended = true) => {
    const p = hero(slot, name, reason);
    const env = { hunt: clone(p.read('hunt')) };
    env.hunt.ended = ended;
    env.hunt.session = Object.assign({}, env.hunt.session, { tally: Object.assign({}, (env.hunt.session || {}).tally || {}, { report }) });
    return { slot, status: 'open', read: (k) => (k in env ? env[k] : p.read(k)) };
  };
  const low = (pm, by, blow) => ({ low: { pm, by, blow, at: 1 }, close: 1 });
  const peers = [
    withReport(0, 'Tess', 'stamina', low(420, 'rat', 'basic')),                 // Close: no row
    withReport(1, 'Wren', 'stamina', low(80, 'rat', 'basic')),                  // Near death, 8%
    withReport(2, 'Bryn', 'stamina', low(30, 'barn_spider', 'venom_spray')),    // Near death, 3%: the lowest, named first
    withReport(3, 'Dorn', 'died', low(0, 'rat', 'basic')),                      // died: the death row's
  ];
  const row = X.N.needsRowsOf({ peers: () => peers, plan: null, wearOn: true }).find((r) => r.kind === 'near_death');
  if (!row || row.slot !== 2 || row.go !== 'prep' || row.label !== 'Change the plan') out.push('the row reads ' + JSON.stringify(row));
  else if (!/^.+ took Bryn down to 3% health with .+\.$/.test(row.text) || /[;—–:]/.test(row.text)) out.push('the row\'s words: ' + row.text);
  const swing = X.N.needsRowsOf({ peers: () => [peers[1]], plan: null, wearOn: true }).find((r) => r.kind === 'near_death');
  if (!swing || !/^[^,]+ took Wren down to 8% health\.$/.test(swing.text)) out.push('a swing reads ' + JSON.stringify(swing && swing.text));
  const calls = withReport(1, 'Wren', 'stamina', { low: { pm: 600, by: 'rat', blow: 'basic', at: 1 }, close: 3 });
  if (!X.N.needsRowsOf({ peers: () => [calls], plan: null, wearOn: true }).some((r) => r.kind === 'near_death')) out.push('three close calls are not Near death');
  /* QA pass 7: "Sol near death" a day later; read on an away card (alerts.seen endread:<session>), it is gone */
  const readNear = Object.assign({}, calls, { record: { residue: { alerts: { seen: ['endread:' + FIXTURE.hunt.session_id] } } } });
  if (X.N.needsRowsOf({ peers: () => [readNear], plan: null, wearOn: true }).some((r) => r.kind === 'near_death')) out.push('a near death read on the away card came back');
  const quiet = [peers[0], peers[3], withReport(1, 'Wren', 'stamina', low(80, 'rat', 'basic'), false)];
  if (X.N.needsRowsOf({ peers: () => quiet, plan: null, wearOn: true }).some((r) => r.kind === 'near_death')) out.push('a Close hunt, a death or a hunt still running made the row');
  const data = X.D.NEEDS_YOU.map((r) => r.kind);
  if (!(data.indexOf('near_death') === data.indexOf('gear_choice') + 1 && data.indexOf('fell_back') === data.indexOf('near_death') + 1
        && X.D.NEEDS_YOU[data.indexOf('fell_back')].band === 'costs')) out.push('near_death and fell_back are not last in the costs band: ' + data.join(', '));
  return out;
};

/* A hero out hunting: the alpha envelope with its own gear, and what else the case needs. */
function outOn(slot, hunt, extra = {}) {
  const env = Object.assign(clone(FIXTURE), extra);
  env.hunt = Object.assign({}, env.hunt, { hunt_id: hunt, ended: false, session: Object.assign({}, env.hunt.session || {}, { end_reason: null }) });
  return { slot, status: 'open', read: (k) => env[k], env };
}
const RARE_ID = 'aaaaaaaa-0000-4000-8000-000000000111';
const RARE = { sell_left: 9, pieces: [{ id: RARE_ID, base: 'bronze_platebody', slot: 'body', rarity: 'rare', traits: [{ id: RARE_TRAIT, rank: 1 }], signature: null, il: 1, ground: 'mill_cellar', depth: 1, found_by: 0, session: null,
  found_at: '2026-11-21T10:00:00Z', worn: null, listed: null }] };
/* an archer in plate: its role is dressed in medium (upgrade-pick.js dressWeight), so the leather body is the upgrade, and taking the plate off lowers max Health, which a hunt refuses */
const MEDIUM = { held: [], paid_today: 0, per_day: 5, held_max: 2, weight: 'medium', order: [], recent: [] };
const heldBack = (slot, bag, extra = {}) => outOn(slot, 'bellstone_cut', Object.assign({ equipment: { weapon: 'practice_bow', body: 'bronze_platebody' }, inventory: bag, tally: MEDIUM }, extra));
const deepAt = (step) => ({ danger: { risk: 'steady', held: { bellstone_cut: step }, playing: { hunt: 'bellstone_cut', from: 'steady', risk: 'steady', start: 100, step, cool: 0 } } });

/* NY-REGEAR (played 2026-12-23: the card's one press took four heroes out of their hunt for gear the hunt itself lets on, and the next hunt
   started Depths higher up): what goes on in the hunt is put on there; what cannot is named, and going out for it is the player's own press. */
ARMS['NY-REGEAR'] = async (X) => {
  const out = [];
  const { BOSS_CALLS } = await import(pathToFileURL(join(ROOT, 'src/data/boss-calls.js')).href);
  const room = Object.values(BOSS_CALLS)[0].hunt;
  const gearRow = (peers, wearOn = true) => X.N.needsRowsOf({ peers: () => peers, plan: null, wearOn }).find((r) => r.kind === 'gear_choice');
  const is = (what, r, want) => {
    const got = r ? { text: r.text, note: r.note || '', go: r.go, label: r.label, slots: r.slots || [r.slot], also: r.also ? r.also.go + ' ' + r.also.slots.join() : '' } : null;
    if (JSON.stringify(got) !== JSON.stringify(want)) out.push(what + ' reads ' + JSON.stringify(got));
  };
  const one = '1 hero is hunting with better gear in the bag.', two = '2 heroes are hunting with better gear in their bags.', stay = { go: 'equip_hunt', label: 'Equip Upgrades' }, leave = 'Equip Upgrades and Hunt';
  const plate = (slot, hunt = 'mill_cellar') => outOn(slot, hunt, { equipment: {}, inventory: Object.assign({}, FIXTURE.inventory, { bronze_platebody: 1 }) });
  is('a hero out hunting', gearRow([plate(2)]), { text: one, note: '', ...stay, slots: [2], also: '' });
  if (gearRow([plate(2, room)])) out.push('a boss room offers the press');
  if (gearRow([Object.assign(plate(2), { leaveCountdown: () => ({ s: 20 }) })])) out.push('a hero on its way home is offered the press');
  const town = hero(1, 'Bryn', 'stamina', { equipment: {}, inventory: Object.assign({}, FIXTURE.inventory, { bronze_helm: 1 }) });
  const r3 = gearRow([plate(2), town], false);
  if (!r3 || r3.go !== 'bag' || r3.slot !== 1) out.push('a hero in town waiting on gear does not go first: ' + JSON.stringify(r3));
  /* A RARE goes on in a hunt (1490-hunt-equip-pieces.sql), the account's one to one hero; in town no Start puts it on, so it is said */
  const rare = (slot, extra) => outOn(slot, 'mill_cellar', Object.assign({ pieces: RARE }, extra));
  is('a hunting hero with only a Rare to put on', gearRow([rare(2)]), { text: one, note: '', ...stay, slots: [2], also: '' });
  is('two heroes over the account\'s one Rare', gearRow([rare(2), rare(3)]), { text: one, note: '', ...stay, slots: [2], also: '' });
  const r6 = gearRow([hero(1, 'Bryn', 'stamina', { pieces: RARE })]);
  if (!r6 || r6.go !== 'bag' || r6.slot !== 1) out.push('a Rare no Start puts on is not said in town: ' + JSON.stringify(r6));
  /* WHAT THE HUNT REFUSES: named, and the way out for it is the player's to press */
  const no = "Leather Body can't be equipped during a hunt.", lower = '\nReturning to the hunt can reduce its Depth.';
  is('a piece the hunt refuses, alone', gearRow([heldBack(0, { leather_body: 1 })]), { text: one, note: no, go: 'regear', label: leave, slots: [0], also: '' });
  is('...at a Depth to lose', gearRow([heldBack(0, { leather_body: 1 }, deepAt(150))]), { text: one, note: no + lower, go: 'regear', label: leave, slots: [0], also: '' });
  is('...at Depth 1', gearRow([heldBack(0, { leather_body: 1 }, deepAt(80))]), { text: one, note: no, go: 'regear', label: leave, slots: [0], also: '' });
  is('one that goes on and one that does not', gearRow([plate(2), heldBack(3, { leather_body: 1 })]), { text: two, note: no, ...stay, slots: [2], also: 'regear 3' });
  /* two of four gone, and the two left hunting fell from Depth 20 to 10 (played 2026-12-23): it is said with the rest still out, too */
  const party = (cs, seat) => { cs.env.party = { id: 'aaaaaaaa-0000-4000-8000-000000000222', hunt: 'bellstone_cut', self_seat: seat, leader_seat: 0, max: 4, members: [0, 1].map((x) => ({ seat: x, name: 'Hero ' + x, hunting: true })) }; return cs; };
  const pair = () => [party(heldBack(0, { leather_body: 1 }, deepAt(150)), 0), party(heldBack(1, {}, deepAt(150)), 1)];
  is('one of a party still hunting', gearRow(pair()), { text: one, note: no + lower, go: 'regear', label: leave, slots: [0], also: '' });
  /* PIECES ON THEIR WAY: the first press keeps its place, off, until they land, so the press that takes a hero out never slides under the pointer */
  const going = (left) => heldBack(0, { leather_body: 1 }, { hunt_equip: { pending: [{ equip_slot: 'helmet', item: 'bronze_helm', piece: null, lands_at_ms: Date.now() + left }] } });
  const r7 = gearRow([going(30000)]), r8 = gearRow([going(-1000)]);
  if (!r7 || r7.go !== 'equip_hunt' || r7.off !== true || r7.label !== 'Equipping…' || !r7.also || r7.also.go !== 'regear') out.push('with a piece on its way the row reads ' + JSON.stringify(r7));
  if (!r8 || r8.go !== 'regear' || r8.also) out.push('with that piece landed the row reads ' + JSON.stringify(r8));
  /* an archer's legs go on, and its body is still named: a role is never handed another weight's legs to make up for the plate (Tyler 2026-12-23) */
  is('legs that go on beside a body that does not', gearRow([heldBack(0, { leather_body: 1, leather_pants: 1 })]), { text: one, note: no, ...stay, slots: [0], also: 'regear 0' });
  return out;
};

ARMS['NY-EQUIP'] = async (X) => {
  const out = [];
  const plate = (slot, extra) => outOn(slot, 'mill_cellar', Object.assign({ equipment: {}, inventory: { bronze_platebody: 1, bronze_helm: 1 } }, extra));
  const run = async (heroes, answer) => {
    const sent = [], loads = [];
    for (const cs of heroes) cs.load = async (b) => { loads.push([cs.slot, !!b]); };
    const account = { character: (s) => heroes.find((h) => h.slot === s) || null, server: { rpc: async (n, a) => { sent.push([n, a.p_slot, a.p_ops]); return answer(a.p_slot); } } };
    return { r: await X.U.equipInHunt(account, heroes.map((h) => h.slot)), sent, loads };
  };
  const yes = () => ({ ok: true, status: 200, body: { ok: true } });
  const a = await run([plate(0), plate(2)], yes), both = { body: 'bronze_platebody', helmet: 'bronze_helm' };
  const ops = (x) => x.sent.map(([n, s, o]) => n + ' ' + s + ' ' + Object.keys(o).sort().map((k) => k + '=' + (o[k] && o[k].piece ? 'rare' : o[k])).join());
  const want = [0, 2].map((s) => 'hr_hunt_equip ' + s + ' ' + Object.keys(both).sort().map((k) => k + '=' + both[k]).join());
  if (JSON.stringify(ops(a)) !== JSON.stringify(want) || a.r.on !== 4 || a.r.stop) out.push('the press sent ' + JSON.stringify(ops(a)) + ' and answered ' + JSON.stringify(a.r));
  /* one Rare, two heroes it suits: the first gets it, the second its own plain one */
  const b = await run([plate(0, { pieces: RARE, inventory: {} }), plate(2, { pieces: RARE, inventory: { bronze_platebody: 1 } })], yes);
  if (JSON.stringify(ops(b)) !== '["hr_hunt_equip 0 body=rare","hr_hunt_equip 2 body=bronze_platebody"]') out.push('one Rare went to ' + JSON.stringify(ops(b)));
  /* a refusal is its hero's alone; a lost answer stops the press */
  const c = await run([plate(0), plate(2)], (s) => (s === 0 ? { ok: true, status: 200, body: { ok: false, error: 'hunt_leaving' } } : yes()));
  if (c.sent.length !== 2 || c.r.on !== 2 || !c.r.stop || c.r.stop.error !== 'hunt_leaving') out.push('after a refusal: ' + JSON.stringify([ops(c), c.r]));
  const d = await run([plate(0), plate(2)], () => ({ ok: false, status: 0, error: 'network' }));
  if (d.sent.length !== 1 || d.r.on !== 0 || !d.r.stop) out.push('after a lost answer: ' + JSON.stringify([ops(d), d.r]));
  return out;
};

/* NY-RECRUITS (Tyler RD-Q6 a, 1053-recruits.sql): the account's one hero whose server section says the recruit press is ready reads
   "3 recruits ready · Join {Name} at Level 5" with Recruit, which opens All characters (go 'recruits'); a press not ready yet, or no
   section (a company of two or more, the press made), is no row. */
ARMS['NY-RECRUITS'] = async (X) => {
  const out = [];
  const offer = (ready) => ({ recruits: { ready, at: 5, level: 5, first: 0, slots: [1, 2, 3], sets: ['tank', 'healer', 'ranger'] } });
  const row = (peers) => X.N.needsRowsOf({ peers: () => peers, plan: null, wearOn: true }).find((r) => r.kind === 'recruits');
  const r1 = row([hero(0, 'Tess', 'stamina', offer(true))]);
  if (!r1 || r1.text !== '3 recruits are ready to join Tess at Level 5.' || r1.label !== 'Recruit' || r1.go !== 'recruits' || r1.slot !== 0) out.push('a ready press reads ' + JSON.stringify(r1));
  const r2 = row([hero(0, 'Tess', 'stamina', offer(false))]);
  if (r2) out.push('a press not ready yet is a row: ' + JSON.stringify(r2));
  const r3 = row([hero(0, 'Tess', 'stamina', { recruits: null }), hero(1, 'Bryn', 'stamina', { recruits: null })]);
  if (r3) out.push('a company with no offer is a row: ' + JSON.stringify(r3));
  if (r1 && /[;—–]/.test(r1.text)) out.push('the recruits row has a semicolon or a dash');
  return out;
};

/* NY-HELD (R7 art pass 2026-11-22, the away card read "Go to Meadowbrook Thicket" twice: the outgrown row's press and the hero's own gold
   one): a row whose move the card already carries for that hero keeps its words and drops its press; another hero's, another move, or
   nothing held keeps it. The return card hands patchNeeds the moves its hero blocks carry. */
ARMS['NY-HELD'] = async (X) => {
  const out = [];
  const row = X.N.needsRowsOf({ peers: () => [hero(0, 'Tess', 'outgrown')], plan: null, wearOn: true }).find((r) => r.kind === 'outgrown');
  if (!row || row.go !== 'ground' || row.slot !== 0) { out.push('the outgrown row reads ' + JSON.stringify(row)); return out; }
  if (!X.N.pressHeld(row, ['ground:0'])) out.push('the row keeps a press the card already carries for Tess');
  if (X.N.pressHeld(row, ['ground:1']) || X.N.pressHeld(row, ['again:0']) || X.N.pressHeld(row, []) || X.N.pressHeld(row, undefined)) out.push('a press the card does not carry is dropped');
  const away = readFileSync(join(ROOT, 'src/shell/windows/away.js'), 'utf8');
  if (!/needNow\(ctx\), \{ held/.test(away)) out.push('the return card does not hand patchNeeds the moves its hero blocks carry');
  return out;
};

/* NY-BLESS (QA pass 11 B): every surface that names a death's Blessing reads that death's server row, whatever the hero holds now (the death
   used the Blessing up, so `blessingsMissing` is true of every blessed death). One row in, the Needs you row, the popup's words and the hunt
   report's lines out; a row the server said nothing on (past the ledger's 30 days) says nothing. */
ARMS['NY-BLESS'] = async (X) => {
  const out = [];
  const tiers = [{ tier: 1, permille: 500, price: 100, held: false }];
  const row = (over) => Object.assign({ id: 9, at: '2026-11-21T09:00:00Z', hunt: 'mill_cellar', session: FIXTURE.hunt.session_id, monster: 'rat', xp: 135906, xp_lost: { level: 135906 } }, over);
  const CASES = [
    ['used', row({ saved: { level: 135905 }, blessings: 1 }), 'Ulla died and lost 135,906 Level XP. A Blessing saved 135,905 Level XP and is now used up.', 'A Blessing saved 135,905 Level XP and is now used up.', 'Saved by Blessings: 135,905 Level XP'],
    ['used, skills too', row({ saved: { level: 135905, melee: 40 }, blessings: 1 }), 'Ulla died and lost 135,906 Level XP. A Blessing saved 135,905 Level XP + skill XP and is now used up.', 'A Blessing saved 135,905 Level XP and 40 Melee XP and is now used up.', 'Saved by Blessings: 135,905 Level XP + skill XP'],
    ['used, no Level XP kept', row({ saved: {}, blessings: 1 }), 'Ulla died and lost 135,906 Level XP. A Blessing was used up.', 'A Blessing was used up.', ''],
    ['none', row({ saved: null }), 'Ulla died and lost 135,906 Level XP. No Blessing was active.', 'No Blessing was active.', 'No Blessing was active.'],
    ['not said', row({}), 'Ulla died and lost 135,906 Level XP.', '', ''],
  ];
  for (const [name, r, needs, popup, report] of CASES) {
    const cs = hero(0, 'Ulla', 'died', { blessings: { tiers, permille: 0 }, death_log: [r] });
    const got = X.N.needsRowsOf({ peers: () => [cs], plan: null, wearOn: true }).find((x) => x.kind === 'death');
    if (!got || got.text !== needs || got.label !== 'Bless') out.push(name + ': the Needs you row reads ' + JSON.stringify(got));
    const parsed = X.CS.deathLogOf(cs)[0];
    const w = X.DP.deathWords(cs, { session: r.session, row: parsed }).saved;
    if (w !== popup) out.push(name + ': the popup reads ' + JSON.stringify(w));
    const facts = X.HR.reportFacts(X.RS.reportFrom({ low: { pm: 0, by: 'rat', blow: 'basic', at: 1 }, close: 1, fired: {}, waits: {}, bar: [], gear: {}, dry: {}, dealt: {}, healed: {} }), { deaths: [parsed], reason: 'died' });
    const lines = facts ? X.W.riskLines(facts, null).map((l) => l.text).filter((t) => /Bless/.test(t)).join('|') : 'no report';
    if (lines !== report) out.push(name + ': the hunt report reads ' + JSON.stringify(lines));
  }
  return out;
};

/* NY-TOP (lane/r10-more-grounds; 12-targets.md 3.2): a hero whose held step on a Danger-scale ground is the band's top (the server's `danger`
   section) has outgrown it: "{Name} has outgrown {ground}." with "Go to {next}", the next OPEN ground on the scale by its band's floor (Hask's
   Ford's is the Slake since it joined the scale, lane/scale-grounds-2); one step under the top is no row; a ground the server never named held is none. */
ARMS['NY-TOP'] = async (X) => {
  const out = [];
  const FORD = 'hasks_ford', SLAKE = 'the_slake', LAST = 'gallowgate';
  const { DANGER_GROUNDS } = await import(pathToFileURL(join(ROOT, 'src/data/danger.js')).href);
  const top = DANGER_GROUNDS[FORD].topStep;
  /* the server's pays (the `gold_estimate` section): what the advice reads, and nothing else */
  const pays = (lv, o) => ({ gold_estimate: { level: lv, grounds: Object.fromEntries(Object.entries(o).map(([h, pay]) => [h, { open: 0, pay, xp: 1000, gold: 1000 }])) } });
  const PAYS = { 8: { wickstead: 600 }, 49: { [FORD]: 600, coppercap_warrens: 500 }, 52: { [FORD]: 600, [SLAKE]: 700 }, 78: { [FORD]: 600, [SLAKE]: 650, muster_barrows: 500, pyre_field: 720 } };
  const at = (held, lv = 52) => hero(0, 'Tess', 'stamina', { ...pays(lv, PAYS[lv]), level: Object.assign({}, FIXTURE.level, { level: lv }), danger: { risk: 'steady', held: { [FORD]: held }, playing: { hunt: FORD, from: 'steady', risk: 'steady', start: 0, step: held, cool: 0 } } });
  const rowAt = (held, lv) => X.N.needsRowsOf({ peers: () => [at(held, lv)], plan: null, wearOn: true }).find((r) => r.kind === 'outgrown') || null;
  const row = rowAt(top);
  if (!row || row.go !== 'ground' || row.slot !== 0 || row.hunt !== SLAKE || row.text !== 'Tess is ready for The Slake.' || row.label !== 'Go') out.push('a hero held at the top reads ' + JSON.stringify(row));
  if (rowAt(top - 1)) out.push('a hero one step under the top was told it outgrew the ground');
  /* QA pass 10: a Level 8 hero held at a ground's top read "Ready for: Coppercap Warrens" (32-50): no advice the Hunts list calls over its Level */
  for (const lv of [8, 49]) if (rowAt(top, lv)) out.push('a Level ' + lv + ' hero was told it is ready for The Slake (Levels 50-65): ' + JSON.stringify(rowAt(top, lv)));
  /* ...nor one under it: past The Slake and the Barrows, the next ground in range */
  const high = rowAt(top, 78);
  if (!high || high.hunt !== 'pyre_field') out.push('a Level 78 hero at Hask\'s Ford\'s top reads ' + JSON.stringify(high));
  /* QA pass 11 A10: a four of the Sewer at 15, held at its top, read "Ready for Wickstead", which paid it less. What pays it 1.1 of the Sewer is a move, a tie or
     less is none, and no number is no row */
  /* (the Thicket at 13 since the early Levels: the Sewer ends at 9, so a hero of 15 there is told to move whatever the next ground pays) */
  const WOOD = 'meadowbrook_thicket', sTop = DANGER_GROUNDS[WOOD].topStep;
  const seated = (o) => X.N.needsRowsOf({ peers: () => [hero(0, 'Tess', 'stamina', { ...(o ? pays(13, o) : {}), level: Object.assign({}, FIXTURE.level, { level: 13 }),
    danger: { risk: 'steady', held: { [WOOD]: sTop }, playing: { hunt: WOOD, from: 'steady', risk: 'steady', start: 0, step: sTop, cool: 0 } } })],
    plan: null, wearOn: true }).find((r) => r.kind === 'outgrown') || null;
  if (seated({ [WOOD]: 700, wickstead: 690 }) || seated({ [WOOD]: 700, wickstead: 765 })) out.push('a company of the Thicket was sent to the same pay or less: ' + JSON.stringify(seated({ [WOOD]: 700, wickstead: 765 })));
  if (!seated({ [WOOD]: 700, wickstead: 775 }) || seated({ [WOOD]: 700, wickstead: 775 }).hunt !== 'wickstead') out.push('a company that earns 1.1 of the Thicket in Wickstead reads ' + JSON.stringify(seated({ [WOOD]: 700, wickstead: 775 })));
  if (seated(null) || seated({})) out.push('a company the server sent no pay is told ' + JSON.stringify(seated(null) || seated({})));
  /* the Ash Gardens' top (90-99; Krell's Hold's 85-110 until v0.3.16): the next grounds up the scale (Carter's Rest, the Catacomb wings) are staged, so the end of the open road */
  /* past a ground's Levels at any Depth (2026-12-29: a Level 15 party held at Depth 13 of the Sewer, which ends at 9, was told nothing); inside them, only at the top */
  const SEWER = 'millrace_sewer', mid = Math.round((DANGER_GROUNDS[SEWER].floorStep + DANGER_GROUNDS[SEWER].topStep) / 2);
  const low = (lv, o) => X.N.needsRowsOf({ peers: () => [hero(0, 'Tess', 'stamina', { ...pays(lv, o), level: Object.assign({}, FIXTURE.level, { level: lv }),
    danger: { risk: 'steady', held: { [SEWER]: mid }, playing: { hunt: SEWER, from: 'steady', risk: 'steady', start: 0, step: mid, cool: 0 } } })], plan: null, wearOn: true }).find((r) => r.kind === 'outgrown') || null;
  const late = low(15, { [SEWER]: 500, wickstead: 600 });
  if (!late || late.hunt !== 'wickstead' || late.text !== 'Tess is ready for Wickstead.') out.push('a Level 15 hero in the middle of the Sewer reads ' + JSON.stringify(late));
  if (low(9, { [SEWER]: 500, [WOOD]: 600 })) out.push('a Level 9 hero in the middle of the Sewer was told to move on');
  const mTop = DANGER_GROUNDS[LAST].topStep;
  const mt = X.N.needsRowsOf({ peers: () => [hero(0, 'Tess', 'stamina', { danger: { risk: 'steady', held: { [LAST]: mTop },
    playing: { hunt: LAST, from: 'steady', risk: 'steady', start: 0, step: mTop, cool: 0 } } })], plan: null, wearOn: true }).find((r) => r.kind === 'outgrown');
  if (!mt || mt.text !== 'Tess reached the maximum Depth.' || mt.label !== '' || mt.hunt !== null) out.push('the Ash Gardens held at its top reads ' + JSON.stringify(mt));
  const none = X.N.needsRowsOf({ peers: () => [hero(0, 'Tess', 'stamina', { danger: { risk: 'steady', held: {}, playing: null } })], plan: null, wearOn: true });
  if (none.some((r) => r.kind === 'outgrown')) out.push('a hero with nothing held was told it outgrew a ground');
  return out;
};

/* NY-UNDER (Tyler 2026-12-18, an under-leveled four at Hask's Ford, 40-52): far under the floor of the ground it hunts is a costs row, the furthest
   under first, with "Go to" the advice when that is a lower ground; 9 Levels under is none, and a hero on its own ground is none. */
ARMS['NY-UNDER'] = async (X) => {
  const out = [];
  const FORD = 'hasks_ford';
  const pays = (lv, o) => ({ gold_estimate: { level: lv, grounds: Object.fromEntries(Object.entries(o).map(([h, pay]) => [h, { open: 0, pay, xp: 1000, gold: 1000 }])) } });
  const at = (slot, name, lv, o) => hero(slot, name, 'stamina', { ...(o ? pays(lv, o) : {}), level: Object.assign({}, FIXTURE.level, { level: lv }),
    danger: { risk: 'steady', held: { [FORD]: 560 }, playing: { hunt: FORD, from: 'steady', risk: 'steady', start: 0, step: 560, cool: 0 } } });
  const rowOf = (peers) => X.N.needsRowsOf({ peers: () => peers, plan: null, wearOn: true }).find((r) => r.kind === 'under_level') || null;
  const row = rowOf([at(0, 'Tess', 30, { wickstead: 900, [FORD]: 400 })]);
  if (!row || row.text !== 'Tess is 10 Levels too low for Hask\'s Ford.' || row.go !== 'ground' || row.slot !== 0) out.push('a Level 30 hero at Hask\'s Ford reads ' + JSON.stringify(row));
  else if (!row.hunt || row.hunt === FORD || !/^Go to /.test(row.label)) out.push('the row sends a Level 30 hero to ' + JSON.stringify(row));
  if (rowOf([at(0, 'Tess', 31)])) out.push('a hero 9 Levels under was told it is far under');
  if (rowOf([at(0, 'Tess', 45)])) out.push('a hero on its own ground was told it is under it');
  const two = rowOf([at(0, 'Tess', 29), at(1, 'Wren', 20)]);
  if (!two || two.slot !== 1 || two.text !== 'Wren is 20 Levels too low for Hask\'s Ford.') out.push('the furthest under is not named first: ' + JSON.stringify(two));
  const none = rowOf([at(0, 'Tess', 30)]);
  if (!none || none.label !== '' || none.hunt !== null) out.push('with no advice said the row still offers a ground: ' + JSON.stringify(none));
  return out;
};

/* NY-TALENTS (new player review, 2026-12-30: seven Talent Points waited unsaid at Level 9 after Allocate Manually): the hero with the most points
   to place by hand, and a press that opens Talents on it; none with none waiting or with Auto-Allocate placing them. */
ARMS['NY-TALENTS'] = async (X) => {
  const out = [], tal = (level, more = {}) => ({ talents: { live: true, level, auto: false, hand: 'shield', points: {}, weapons: {}, hearth: {}, ...more } });
  const rowOf = (peers) => X.N.needsRowsOf({ peers: () => peers, plan: null, wearOn: true }).find((r) => r.kind === 'talent_points') || null;
  const n = (s) => Number((/has (\d+) Talent Points? to spend/.exec(s) || [])[1]);
  const one = rowOf([hero(0, 'Tess', 'stamina', tal(4)), hero(1, 'Wren', 'stamina', tal(9))]), low = rowOf([hero(0, 'Tess', 'stamina', tal(4))]);
  if (!one || !/^Wren has /.test(one.text) || !(n(one.text) > n((low || {}).text)) || one.label !== 'View Talents' || one.go !== 'talents' || one.slot !== 1) out.push('two heroes with points read ' + JSON.stringify([one, low]));
  if (rowOf([hero(0, 'Tess', 'stamina', tal(9, { auto: true, weapons: { shield: { follow: 'gatehouse', steps: { gatehouse: 1 } } } }))])) out.push('points Auto-Allocate places are asked for');
  if (rowOf([hero(0, 'Tess', 'stamina', { talents: null })])) out.push('a hero with no Talents is asked for some');
  return out;
};
/* NY-UNBLESSED (playtest loop 6, 2026-12-20: the recruits hunted two hours unblessed): while a Blessing is free, one costs row counts every hero
   without one, with Bless all; a priced Blessing, a blessed company and a death row that already asks make none. */
ARMS['NY-UNBLESSED'] = async (X) => {
  const out = [];
  const bl = (held, price = 0) => ({ blessings: { tiers: [{ tier: 1, permille: 500, price, held }], permille: held ? 500 : 0, free_until: 30 } });
  const rowOf = (peers) => X.N.needsRowsOf({ peers: () => peers, plan: null, wearOn: true }).find((r) => r.kind === 'unblessed') || null;
  const three = rowOf([hero(0, 'Tess', 'stamina', bl(true)), hero(1, 'Wren', 'stamina', bl(false)), hero(2, 'Bryn', 'stamina', bl(false))]);
  if (!three || three.text !== '2 heroes have no Blessing. It\'s free until Level 30.' || three.label !== 'Bless all' || three.go !== 'bless_all' || three.slot !== 1) out.push('two bare heroes read ' + JSON.stringify(three));
  const one = rowOf([hero(0, 'Tess', 'stamina', bl(true)), hero(1, 'Wren', 'stamina', bl(false))]);
  if (!one || one.text !== 'Wren has no Blessing. It\'s free until Level 30.' || one.label !== 'Bless') out.push('one bare hero reads ' + JSON.stringify(one));
  if (rowOf([hero(0, 'Tess', 'stamina', bl(true))])) out.push('a blessed hero is asked to bless');
  if (rowOf([hero(0, 'Tess', 'stamina', bl(false, 900))])) out.push('a priced Blessing is offered on the away card');
  const died = { ...bl(false), death_log: [{ id: 7, at: '2026-11-21T09:00:00Z', hunt: 'mill_cellar', session: FIXTURE.hunt.session_id, monster: 'rat', xp: 4200, xp_lost: { level: 4200 }, saved: null }] };
  if (rowOf([hero(1, 'Wren', 'died', died)])) out.push('a death row and this one both ask to bless');
  return out;
};

const MUTANTS = [
  ['the fewest points are named', 'NY-TALENTS', 'src/shell/needs-you/talent-points.js', 'toPlace(b) - toPlace(a)', 'toPlace(a) - toPlace(b)'],
  ['points Auto-Allocate places are asked for', 'NY-TALENTS', 'src/session/talent-sections.js', '(tl.auto && buildOf(tl, tl.hand).follow)', 'false'],
  ['a priced Blessing is offered', 'NY-UNBLESSED', 'src/shell/needs-you/unblessed.js', 'x.price === 0', 'x.price >= 0'],
  ['two rows ask to bless', 'NY-UNBLESSED', 'src/shell/needs-you/unblessed.js', ' || death.rowOf(ctx)', ''],
  ['under the floor by any gap is a row', 'NY-UNDER', 'src/shell/needs-you/under-level.js', 'if (gap >= FAR_UNDER_LEVELS)', 'if (gap > 0)'],
  ['the nearest under is named first', 'NY-UNDER', 'src/shell/needs-you/under-level.js', 'b.gap - a.gap', 'a.gap - b.gap'],
  ['the under row offers no ground', 'NY-UNDER', 'src/shell/needs-you/under-level.js', 'to.band[0] < r.band[0] ? to : null', 'false ? a.row : null'],
  ['past the ground\'s Levels, only the top is outgrown', 'NY-TOP', 'src/shell/needs-you/outgrown.js', '!(top || past(cs, ground))', '!top'],
  ['the top is never outgrown', 'NY-TOP', 'src/session/danger-sections.js', 'd.held[hunt] >= DANGER_GROUNDS[hunt].topStep', 'd.held[hunt] > DANGER_GROUNDS[hunt].topStep'],
  ['outgrown a step under the top', 'NY-TOP', 'src/session/danger-sections.js', 'd.held[hunt] >= DANGER_GROUNDS[hunt].topStep', 'd.held[hunt] >= DANGER_GROUNDS[hunt].topStep - 1'],
  ['a staged ground is the next one', 'NY-TOP', 'src/session/danger-sections.js', 'if (!h || h.staged === true || ', 'if (!h || '],
  ['the top row names no next ground', 'NY-TOP', 'src/shell/needs-you/outgrown.js', '      const next = nextOf(cs, ground);\n', '      const next = null;\n'],
  ['the top row is the next ground up the scale, whatever it pays (QA passes 10 and 11)', 'NY-TOP', 'src/shell/needs-you/outgrown.js', '      const next = nextOf(cs, ground);\n', '      const next = nextScaleGround(ground);\n'],
  ['the top row sends a company to less pay', 'NY-TOP', 'src/shell/hunt-list.js', 'pays[advice.row.hunt] * 1000 < pays[hunt] * MOVE_ON_PM', 'false'],
  ['the top row reads no pay the server sent', 'NY-TOP', 'src/session/gold-estimate-sections.js', '.map(([h, g]) => [h, g.pay])) : null;', '.map(([h]) => [h, 1000])) : null;'],
  ['a press the card carries is kept on its row', 'NY-HELD', 'src/shell/needs-you.js', "&& held.includes(row.go + ':' + row.slot)", '&& false'],
  ['any held move drops the press', 'NY-HELD', 'src/shell/needs-you.js', "&& held.includes(row.go + ':' + row.slot)", '&& held.length > 0'],
  ['the recruits row shows before the press is ready', 'NY-RECRUITS', 'src/shell/needs-you/recruits.js', '      if (!o || !o.ready) continue;\n', '      if (!o) continue;\n'],
  ['the recruits row opens nothing', 'NY-RECRUITS', 'src/shell/needs-you/recruits.js', "go: 'recruits', slot: cs.slot", 'slot: cs.slot'],
  ['the visiting press is offered for a boss room', 'NY-REGEAR', 'src/shell/needs-you/gear-choice.js', '!!hunt && !roomOfHunt(hunt) && ', '!!hunt && '],
  ['a hero out hunting is never offered the press', 'NY-REGEAR', 'src/shell/needs-you/gear-choice.js', 'huntGear(cs) && !leaving(cs); })', 'false; })'],
  ['a hero on its way home is offered the press', 'NY-REGEAR', 'src/shell/needs-you/gear-choice.js', ' && !leaving(cs); })', '; })'],
  ['the press leaves the hunt for gear the hunt lets on', 'NY-REGEAR', 'src/shell/needs-you/gear-choice.js', "'equip_hunt', g.now)", "'regear', g.now)"],
  ['a piece the hunt refuses is never said', 'NY-REGEAR', 'src/shell/hunt-upgrades.js', "held: plan.picks.filter((p) => !on.has(keyOf(p)) && !coming.has(p.slot))", 'held: []'],
  ['the way back is said to cost Depth at Depth 1', 'NY-REGEAR', 'src/shell/hunt-upgrades.js', 'now.depth > first.depth', 'now.depth >= first.depth'],
  ['the press that leaves the hunt slides under the pointer', 'NY-REGEAR', 'src/shell/needs-you/gear-choice.js', 'g.coming.length ?', 'false ?'],
  ['a landed piece keeps the press off', 'NY-REGEAR', 'src/shell/needs-you/gear-choice.js', 'p.landsAtMs > now', 'p.landsAtMs > 0'],
  ['one Rare is offered to two heroes', 'NY-REGEAR', 'src/shell/hunt-upgrades.js', '  for (const p of cut.picks) if (p.piece) taken.add(p.piece);\n', ''],
  ['a Rare no Start puts on is never said', 'NY-REGEAR', 'src/shell/needs-you/gear-choice.js', '|| plan.picks.some((p) => p.piece || p.byHand) || plan', '|| plan'],
  ['the press sends one Rare for two heroes', 'NY-EQUIP', 'src/shell/hunt-upgrades.js', 'const { ops, now } = upgradesIn(cs, taken, party);', 'const { ops, now } = upgradesIn(cs);'],
  ['one refusal stops every hero', 'NY-EQUIP', 'src/shell/hunt-upgrades.js', '    if (answerLost(r)) return { on, stop: stop || r };', '    return { on, stop: r };'],
  ['a lost answer sends the rest', 'NY-EQUIP', 'src/shell/hunt-upgrades.js', '    if (answerLost(r)) return { on, stop: stop || r };\n', ''],
  ['the rows lose the data\'s order', 'NY-RANK', 'src/shell/needs-you.js', '  const all = [...byKind.values()].sort((a, b) => RANK.get(a.kind) - RANK.get(b.kind));', '  const all = [...byKind.values()];'],
  ['four rows show', 'NY-RANK', 'src/shell/needs-you.js', 'return { shown: all.slice(0, shown), more: Math.max(0, all.length - shown) };', 'return { shown: all.slice(0, shown + 1), more: Math.max(0, all.length - shown - 1) };'],
  ['a kind shows twice', 'NY-RANK', 'src/shell/needs-you.js', " || byKind.has(r.kind)) continue;\n    byKind.set(r.kind, r);", ") continue;\n    byKind.set(r.kind + byKind.size, Object.assign({}, r));"],
  ['plain gear is a decision with the line on', 'NY-HEROES', 'src/shell/needs-you/gear-choice.js', 'if ((!ctx.wearOn && plan', 'if ((plan'],
  ['a death with a Blessing missing is not a row', 'NY-HEROES', 'src/shell/needs-you/death.js', "h.endReason !== 'died' || blessingsMissing(cs) !== true", "h.endReason !== 'died' || blessingsMissing(cs) !== false"],
  ['an ending may run a hunt', 'NY-DATA', 'src/data/hunt-after.js', "    if (/hunt/.test(c.runs)) out.push(c.id + ': an ending may not start a hunt');\n", ''],
  ['four shown by the data', 'NY-DATA', 'src/data/hunt-after.js', 'export const NEEDS_SHOWN = 3;', 'export const NEEDS_SHOWN = 4;'],
  ['a hero who died is also near death', 'NY-NEAR', 'src/shell/needs-you/near-death.js', "if (!h || !h.ended || h.endReason === 'died' || endRead", 'if (!h || !h.ended || endRead'],
  ['a Close hunt is a decision', 'NY-NEAR', 'src/shell/needs-you/near-death.js', "riskWord(r.low.pm, r.close) !== 'near'", "riskWord(r.low.pm, r.close) === 'safe'"],
  ['the highest fall is named first', 'NY-NEAR', 'src/shell/needs-you/near-death.js', 'near.sort((a, b) => a.low.pm - b.low.pm || a.cs.slot - b.cs.slot);', 'near.sort((a, b) => b.low.pm - a.low.pm || a.cs.slot - b.cs.slot);'],
  /* QA pass 11 B: the death's own Blessing */
  ['a used Blessing reads as none active', 'NY-BLESS', 'src/shell/death-popup.js', "  if (!row || row.saved === undefined) return '';\n", "  if (row && typeof row === 'object') return t('report.death_unblessed');\n"],
  ['a row that did not say reads as none active', 'NY-BLESS', 'src/shell/death-popup.js', "  if (!row || row.saved === undefined) return '';\n  if (row.saved === null)", "  if (!row) return '';\n  if (!row.saved)"],
  ['the Needs you row says no Blessing at all', 'NY-BLESS', 'src/shell/needs-you/death.js', ', deathBlessingWords(row)].filter', '].filter'],
  ['the hunt report guesses none active', 'NY-BLESS', 'src/hunt-view/hunt-report.js', 'Math.max(nat(d.blessings) || 0, d.saved === null ? 0 : 1)', 'nat(d.blessings) || 0'],
  /* QA pass 7 */
  ['the reserve is the setting now', 'NY-QA7', 'src/shell/needs-you/cannot-start.js', '  const floor = sessionFloorOf(cs, session);', '  const floor = sessionFloorOf(cs, null);'],
  ['a read ran-out row comes back', 'NY-QA7', 'src/shell/needs-you/cannot-start.js', ' || endRead(cs, h.sessionId)) continue;', ') continue;'],
  ['a Tower spit-out is a death', 'NY-QA7', 'src/shell/needs-you/death.js', '      if (sessionModeOfHunt(h.huntId).deathLossPm === 0) continue;\n', ''],
  /* the death log's parse is the one place a run ground's end leaves the rows (QA pass 8): the coach and the cards read it */
  ['a Tower spit-out is the coach death', 'NY-QA7', 'src/session/character-sections.js', "    if (typeof r.hunt === 'string' && sessionModeOfHunt(r.hunt).deathLossPm === 0) continue;\n", ''],
  ['a read near death comes back', 'NY-NEAR', 'src/shell/needs-you/near-death.js', " || endRead(cs, h.sessionId)) continue;", ") continue;"],
  /* QA pass 6 */
  ['a full bag opens Hunt prep', 'NY-HEROES', 'src/shell/needs-you/cannot-start.js', "go: 'bag' }", "go: 'prep' }"],
  ['a full Storage reads as a full bag', 'NY-HEROES', 'src/shell/needs-you/cannot-start.js', 'storage_full: { text: \'away.needs_storage_full\'', 'storage_full: { text: \'away.needs_bag_full\''],
  ['a gold_out end reads out of gold', 'NY-GOLD', 'src/shell/needs-you/cannot-start.js', "  const floor = sessionFloorOf(cs, session);\n", "  const floor = sessionFloorOf(cs, session);\n  if (floor !== -1) return t('away.needs_ran_out', { name, thing: 'gold' });\n"],
  ['the yard out of gold reads as the reserve', 'NY-GOLD', 'src/shell/needs-you/cannot-start.js', "if (trainedBy(h.huntId)) return", "if (false) return"],
  ['the reserve is not named', 'NY-GOLD', 'src/shell/needs-you/cannot-start.js', "t('away.needs_gold_out', { name, gold: gold(floor) })", "t('away.needs_gold_out_plain', { name })"],
];

async function runAll(X, only) {
  const fails = [];
  for (const [id, arm] of Object.entries(ARMS)) {
    if (only && id !== only) continue;
    let got;
    /* a throw is HARNESS, never its arm's red (tests/_mutant-verdict.mjs): a crash cannot score a mutant */
    try { got = await arm(X); } catch (e) { fails.push(harnessFail(id, e)); continue; }
    for (const g of got) fails.push(id + ' ' + g);
  }
  return fails;
}

async function main() {
  if (!process.argv.includes('--mutate')) {
    const fails = await runAll(await load(ROOT));
    for (const f of fails) console.log('✗ ' + f);
    console.log(fails.length ? `needs-you: ${fails.length} RED` : `needs-you: green (${Object.keys(ARMS).join(', ')})`);
    process.exit(fails.length ? 1 : 0);
  }
  const clean = await runAll(await load(ROOT));
  if (clean.length) { console.error('needs-you --mutate: the clean tree is red: ' + clean.join(' | ')); process.exit(2); }
  let escaped = 0, harness = 0;
  for (const [name, arm, file, find, repl] of MUTANTS) {
    const dir = mkdtempSync(join(tmpdir(), 'hr-ny-'));
    try {
      cpSync(join(ROOT, 'src'), join(dir, 'src'), { recursive: true, filter: (s) => !/\.(png|webp|jpg|ogg|mp3)$/.test(s) });
      const f = join(dir, file);
      const src = readFileSync(f, 'utf8').split(String.fromCharCode(13)).join('');
      if (src.split(find).length !== 2) { console.error(`HARNESS: ${file} has no single ${JSON.stringify(find.slice(0, 60))}`); process.exit(2); }
      writeFileSync(f, src.replace(find, () => repl));
      /* caught only by a line its arm named; a throw is HARNESS (exit 2), nothing at all an escape */
      const v = verdict(await runAll(await load(dir), arm));
      if (v.kind === 'caught') console.log(`  caught  ${name} (${v.rule}): ${v.line.slice(0, 140)}`);
      else if (v.kind === 'harness') { console.log(`  HARNESS ${name} (${arm}): ${v.why.slice(0, 140)}`); harness++; }
      else { console.log(`  ESCAPED ${name} (${arm})`); escaped++; }
    } finally { rmSync(dir, { recursive: true, force: true }); }
  }
  console.log(escaped || harness ? `needs-you --mutate: ${escaped} ESCAPED, ${harness} HARNESS`
    : `needs-you --mutate: ${MUTANTS.length}/${MUTANTS.length} caught, each by its named arm`);
  process.exit(escaped ? 1 : harness ? 2 : 0);
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(2); });
