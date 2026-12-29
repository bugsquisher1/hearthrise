#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/signature-drop.mjs — THE SIGNATURE DROP: THE 29, WHERE EACH ROLLS, AT WHAT RATE, AS WHAT PIECE, BOTH DOORS
// (lane/cloud-signatures-drop, systems, 2026-12-05; 20-v030-the-roads.md 1.3 and 1.3a the designer's rules, src/core/signature-roll.js the roll,
// src/data/signatures.js SIGNATURE_DROPS; CLAUDE.md §4 both paths).
//
//   node tests/signature-drop.mjs               the guard, then its planted mutants
//   node tests/signature-drop.mjs --no-mutants  the guard alone
//
//   SD-1  THE DROPS: SIGNATURE_DROPS is exactly the 23 of 20 1.3 and the last-pool grounds' five (v0.3.18) and Bellstone Cut's one (v0.3.37), the Thicket's Klub, the Smelter's wand and the new weapons' six by number, each on the home 20 1.3 names (its ground, its monster, Captain
//         Hask on Muster Barrows and Lord Krell in his hall; the Chest's three on their locks); all 37 drop: 34 through the settle
//         (homesOn) and the Chest's three on their locks (src/core/chest-signatures.js chestHomes, the server's hr_chest_open), none
//         both; #30, #39, #40 and every row homed on a staged ground have no drop row and roll nowhere (homesOn of every staged ground and
//         every other open ground is empty, no lock prices them); every monster home is killed on its ground (a share of its kills) or
//         is its hall's boss; SIGNATURE_RULES.live is true
//   SD-2  THE BASE (the designer's rule, SIGNATURE_DROPS's header): a slot the ground drops is its plain piece at the ground's base item
//         Level of the kind the Signature's seat wears there; a slot with no plain drop (cape, jewelry) is the slot ladder's piece at that Level or the
//         rung under it; each base fills the Signature's slot
//   SD-3  THE RATE: a home's per-kill chance is one in DROP_HOURS.rarity.signature.everyHours at the ground's reference kills times the
//         monster's share; split over the heroes at the kill; a hero alone at the reference finds one given Signature once in about those
//         hours (sampled on the real roller, its own stream); the hall's chance is the key's hours over the Signature's
//   SD-4  BOTH DOORS, ON THE REAL SETTLE (CLAUDE.md §4): a Muster four on Steady finds the same Signatures for the same heroes in 10-minute
//         windows (the browser closed) and 20-second ones (the hunt viewed); every one is a Muster home's (#5, #6, #36, #38), of the monster
//         its kill was, its depth the server's reading of its step, its base and item Level its row's, one a kill a hero; every other output
//         (items, XP, gold, world) is the hunt's without the roll; Hask's Ford finds only the Ford's; a ground with no home finds none
//   SD-5  THE HALL: Lord Krell's kill rolls the Hall Fire Wand for each hero whose daily prize it is, alone, at step 0, depth 1, never for a
//         hero who took the day's, and the same in 30-second and 60-second windows; the hall's adds roll nothing
//   SD-6  LIVE AND GATED: only the roller, its two engine readers and the two edge files name `signatureDrops`; the edge hands a roll only on
//         the server's switch (instance signature_drops true), with none of the Lab's dials, and carries each piece to the land in the land's
//         words (a Signature-only window with no Trait roll carries pity {}); no module but the rewards and the engine imports the roller
//   SD-7  ONE PIECE A KILL: with the Trait roll handed too, no hero finds a Trait and a Signature on one kill, and the Trait finds are the
//         same with the Signature roll as without it (the Traits' rate and pity are untouched)
//   SD-8  THE CHEST (src/core/chest-signatures.js, the designer's rules): each Chest row's base is the item of its key's own weapon tier
//         in the Signature's slot, of the kind its seat wears there (a cape or a jewel: the slot ladder's piece of that tier), the only one; a
//         key is worth a week of the free hunting day over the family's opens (7 x 10 h / 6), each Signature on its lock at those hours
//         over DROP_HOURS' (one given Signature in 45 h for a hero who opens that lock every week), the ppm the server's; a lock's rows
//         stack inside a sure thing; the Platinum and Silver locks price none
//
// mutant-anchors: src/core/signature-roll.js src/core/hunt-rewards.js src/core/combat-sim.js src/data/signatures.js supabase/functions/hr-accrue/hunt-settle.js src/core/action-rules.js src/core/chest-signatures.js
// ci-step: in-page-9 | Signatures drop - the 37, their homes and bases, the rate, both doors, the hall, one piece a kill, the Chest's three (its planted mutants run inline)
// ci-run: node tools/gen-signature-drops.mjs --check
// ci-run: node tools/mutant-gate.mjs node tools/gen-signature-drops.mjs --selftest
// ci-run: node tests/signature-drop.mjs
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, plant, makeReport, judgeMutants, inMutantBatch } from './hunt-core/fixtures/h1.js';
import { caughtBy, missWhy } from './_mutant-verdict.mjs';
import { sourceQuery } from '../tools/lib/version-stamp.mjs';

const V = sourceQuery(ROOT);
async function load(root) {
  const imp = (p) => import(pathToFileURL(join(root, p)).href + V);
  const M = { root };
  M.SG = await imp('src/data/signatures.js');
  M.SR = await imp('src/core/signature-roll.js');
  M.CHS = await imp('src/core/chest-signatures.js');
  M.CH = await imp('src/data/chests.js');
  M.HSS = await imp('src/data/hunt-sessions.js');
  M.DH = await imp('src/data/drop-hours.js');
  M.DR = await imp('src/core/drop-rate.js');
  M.D = await imp('src/data/danger.js');
  M.G = await imp('src/data/hunt-grounds.js');
  M.GS = await imp('src/data/gear-steps.js');
  M.ITEMS = (await imp('src/data/items.js')).ITEMS;
  M.AB = await imp('src/data/abilities.js');
  M.FAM = (await imp('src/data/gear-tiers.js')).WEAPON_FAMILIES;
  M.LADDERS = await imp('src/data/slot-ladders.js');
  M.SLOT = M.LADDERS.SLOT_ITEMS;
  M.ROLES = await imp('src/data/hunt-roles.js');
  M.rng = await imp('src/core/rng.js');
  M.HS = existsSync(join(root, 'supabase/functions/hr-accrue/hunt-settle.js')) ? await imp('supabase/functions/hr-accrue/hunt-settle.js') : null;
  M.play = async () => (M._play || (M._play = await (await import(pathToFileURL(join(root, 'tests/hunt-core/fixtures/play-ground.mjs')).href)).loadPlay(root)));
  return M;
}

/* 20-v030-the-roads.md 1.3, by home: the ground (a hunt id) each number drops on, or its Hearth Chest lock */
const THE_DROPS = Object.freeze({
  muster_barrows: [5, 6, 36, 38], hasks_ford: [1, 23, 27, 32, 58, 63], the_slake: [17, 20, 22, 34], pyre_field: [4, 9, 11, 24],
  krells_hold: [3, 35, 44, 57], krells_hold_hall: [13], 'chest:bronze': [16], 'chest:gold': [19, 37],
  /* the last-pool grounds (v0.3.18, 2026-12-17), one each */
  the_tanyards: [49, 61], lime_kilns: [50], sallow_moss: [51, 62], cobalt_delvings: [52], gallowgate: [53],
  /* the first one under Level 40 (2026-12-22) */
  bellstone_cut: [54],
  /* Klappa's Klub (Tyler, 2026-12-24), its own item and its own hours */
  meadowbrook_thicket: [55],
  /* Updraft (2026-12-25) */
  greenfire_smelter: [59],
  /* the Chain Scythe's two; the Javelin's (57, 61) and the Grimoire's (58, 62) join the grounds above (Tyler, 2026-12-25: "i kind of like all 6") */
  hobbs_fell: [56], ash_gardens: [60],
  /* Spirit Blades' two (2026-12-27): The Fourth Blade joins Hask's Ford above */
  mosslight_glade: [64],
});
const ALL_N = Object.values(THE_DROPS).flat().length, SETTLE_N = Object.entries(THE_DROPS).filter(([h]) => !h.startsWith('chest:')).flatMap(([, ns]) => ns).length;
const OUT = Object.freeze([30, 39, 40]), OWN_WEAPONS = new Set(['scythe', 'javelin', 'grimoire', 'spirit_blades']);
const FOUR = ['tank', 'ranger', 'mage', 'healer'];
const SECRET = '-4611686018427387904';
const sigOfN = (M, n) => Object.values(M.SG.SIGNATURES).find((s) => s.n === n) || null;

/* one Muster (or other ground) four on Steady at `step` on the real settle, with the roll handed (hours planted fast) */
async function hunt(M, huntId, L, step, o = {}) {
  const P = await M.play();
  const sg = o.roll === false ? null : { found: [], hours: o.hours || 0.05 };
  const tr = o.traits ? { luckPm: {}, pity: {}, found: [], hours: { rare: o.traitHours || 0.05, very_rare: 1e9 } } : null;
  const r = P.run(huntId, L, FOUR, { spanMs: o.spanMs || 900000, windowMs: o.windowMs || 600000, secret: SECRET,
    options: () => ({ risk: 'steady', danger: step }),
    equipment: (role, i, lv) => ({ ...P.kitFor(lv, role), ...(role === 'ranger' ? { ammo: 'steel_arrows' } : {}) }),
    bag: (role) => (role === 'ranger' ? { steel_arrows: { loaded: 400 } } : {}),
    ...(sg ? { signatureDrops: sg } : {}), ...(tr ? { traitDrops: tr } : {}) });
  return { r, found: sg ? sg.found : [], traits: tr ? tr.found : [] };
}

/* the Hall: Lord Krell and his wave softened in place (boss-hall.mjs's way), so the four always win; `left` who has the day's prize */
async function hall(M, o = {}) {
  const P = await M.play();
  const EM = (await import(pathToFileURL(join(M.root, 'src/data/monsters.js')).href + V)).MONSTERS;
  const M0 = (await import(pathToFileURL(join(M.root, 'src/data/monsters.js')).href)).MONSTERS;
  const ids = ['lord_krell', 'hall_hask', 'hall_grave_guard'];
  const keep = new Map();
  for (const tab of new Set([EM, P.MONSTERS, M0])) for (const id of ids) { keep.set(tab, { ...(keep.get(tab) || {}), [id]: tab[id] }); tab[id] = { ...tab[id], hp: 300, atk: 1, level: 5, tier: 1, spells: [], phases: [], overrideAxes: undefined }; }
  try {
    const sg = { found: [], hours: o.hours || 0.5 };
    const r = P.run('krells_hold_hall', 90, FOUR, { ground: M.G.HALL_GROUNDS.krells_hold_hall, spanMs: 600000, windowMs: o.windowMs || 60000, secret: SECRET,
      prizeLeft: o.left || (() => true), equipment: (role, i, lv) => ({ ...P.kitFor(lv, role, true), ...(role === 'ranger' ? { ammo: 'steel_arrows' } : {}) }),
      bag: (role) => (role === 'ranger' ? { steel_arrows: { loaded: 400 } } : {}), signatureDrops: sg, dropEnded: true });
    return { r, found: sg.found };
  } finally { for (const [tab, rows] of keep) for (const [id, row] of Object.entries(rows)) tab[id] = row; }
}

const own = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);

const cases = {
  'SD-1': async (M) => {
    if (M.SG.SIGNATURE_RULES.live !== true) return 'SIGNATURE_RULES.live is ' + M.SG.SIGNATURE_RULES.live + ': Signatures drop in v0.3.0 (1158-arm-signatures.sql)';
    const SD = M.SG.SIGNATURE_DROPS;
    const want = Object.values(THE_DROPS).flat().sort((a, b) => a - b);
    const have = Object.keys(SD).map((id) => (M.SG.SIGNATURES[id] || {}).n).sort((a, b) => a - b);
    if (JSON.stringify(have) !== JSON.stringify(want)) return 'the drop rows are #' + have.join(', #') + ', not the 23 of 20 1.3 and the last pool\'s five, Bellstone Cut\'s one, the Thicket\'s, the Smelter\'s and the new weapons\' six and Spirit Blades\' two';
    for (const n of OUT) { const s = sigOfN(M, n); if (s && own(SD, s.id)) return '#' + n + ' ' + s.id + ' has a drop row (out of v0.3.0)'; }
    for (const [home, ns] of Object.entries(THE_DROPS)) {
      for (const n of ns) {
        const s = sigOfN(M, n), d = SD[s.id];
        if (home.startsWith('chest:')) {
          if (!d || d.chest !== home.slice(6) || own(d, 'ground') || s.home.kind !== 'chest' || s.home.id !== d.chest) return '#' + n + ' is not on the ' + home + ' lock: ' + JSON.stringify(d);
          continue;
        }
        if (!d || d.ground !== home) return '#' + n + ' ' + s.id + ' drops on ' + (d && d.ground) + ', 20 1.3 says ' + home;
        if (s.home.kind !== 'monster') return '#' + n + ' is homed on a ' + s.home.kind;
        const g = M.G.OPEN_HALL_GROUNDS[home] || M.G.OPEN_GROUNDS[home];
        if (!g) return '#' + n + ': ' + home + ' is not open';
        const ok = M.G.OPEN_HALL_GROUNDS[home] ? (await import(pathToFileURL(join(M.root, 'src/data/boss-halls.js')).href + V)).hallBossOf(g) === s.home.id
          : (M.DR.killShares(g) || {})[s.home.id] > 0;
        if (!ok) return '#' + n + ' ' + s.id + ': its home ' + s.home.id + ' is never killed on ' + home;
      }
    }
    /* the Captain and the Lord are in it */
    if (SD.drowned_signet.ground !== 'muster_barrows' || SD.hall_fire_wand.ground !== 'krells_hold_hall') return 'Captain Hask or Lord Krell has no drop';
    /* no row homed on a staged ground, and nothing rolls anywhere but the five grounds and the hall */
    const staged = Object.keys(M.G.HUNT_GROUNDS).filter((g) => !own(M.G.OPEN_GROUNDS, g));
    if (!staged.length) return 'CONTROL: no staged ground to read';
    for (const g of staged) if (Object.keys(M.SR.homesOn(g)).length) return 'the staged ground ' + g + ' rolls ' + JSON.stringify(M.SR.homesOn(g));
    /* ...even with a drop row written on it: a staged ground's own Signature (#42, the Night Carter's Boots on Carter's Rest) */
    const boots = M.SG.SIGNATURES.night_carters_boots;
    if (!boots || own(M.G.OPEN_GROUNDS, 'carters_rest')) return 'CONTROL: no staged Signature to plant';
    if (Object.keys(M.SR.homesOn('carters_rest', { night_carters_boots: { ground: 'carters_rest', base: 'steel_boots' } })).length) return 'a drop row on the staged Carter\'s Rest rolls';
    const rolling = [...Object.keys(M.G.OPEN_GROUNDS), ...Object.keys(M.G.OPEN_HALL_GROUNDS)].filter((g) => Object.keys(M.SR.homesOn(g)).length).sort();
    if (JSON.stringify(rolling) !== JSON.stringify(Object.keys(THE_DROPS).filter((h) => !h.startsWith('chest:')).sort())) return 'Signatures roll on ' + rolling.join(', ');
    for (const g of ['carters_rest', 'ox_road', 'wyvern_roost', 'unmarked_catacombs']) if (own(M.G.OPEN_GROUNDS, g)) return g + ' is open: 20 1.3 stages it';
    const rolled = new Set([...Object.keys(M.G.OPEN_GROUNDS), ...Object.keys(M.G.OPEN_HALL_GROUNDS)].flatMap((g) => Object.values(M.SR.homesOn(g)).flat().map((h) => h.id)));
    if (rolled.size !== SETTLE_N) return rolled.size + ' Signatures roll through the settle, want ' + SETTLE_N + ' (all less the Chest\'s three)';
    for (const n of OUT) { const s = sigOfN(M, n); if (s && rolled.has(s.id)) return '#' + n + ' rolls'; }
    /* the Chest's three drop on their locks (the rule prices each), never also through the settle: every one drops */
    const homes = M.CHS.chestHomes();
    const atChest = Object.entries(homes).flatMap(([lock, xs]) => xs.map((h) => 'chest:' + lock + ':' + h.n)).sort();
    const wantChest = Object.entries(THE_DROPS).filter(([h]) => h.startsWith('chest:')).flatMap(([h, ns]) => ns.map((n) => h + ':' + n)).sort();
    if (JSON.stringify(atChest) !== JSON.stringify(wantChest)) return 'the Chest prices ' + JSON.stringify(atChest) + ', want ' + JSON.stringify(wantChest);
    const both = Object.values(homes).flat().filter((h) => rolled.has(h.id));
    if (both.length) return both[0].id + ' drops at the Chest and through the settle';
    if (rolled.size + atChest.length !== ALL_N) return (rolled.size + atChest.length) + ' of the ' + ALL_N + ' drop';
    for (const n of OUT) { const s = sigOfN(M, n); if (s && Object.values(homes).flat().some((h) => h.id === s.id)) return '#' + n + ' drops at the Chest'; }
    return null;
  },
  'SD-2': (M) => {
    const TS = M.GS.GEAR_STEPS.traitSlots;
    const noPlain = new Set(Object.keys(M.LADDERS.TRAIT_LADDER));
    const weight = { plate: 'plate', heavy: 'plate', medium: 'leather', light: 'cloth' };
    let read = 0;
    for (const [id, d] of Object.entries(M.SG.SIGNATURE_DROPS)) {
      if (!own(d, 'ground')) continue;
      read += 1;
      const s = M.SG.SIGNATURES[id], it = M.ITEMS[d.base];
      if (!it) return id + ': base ' + d.base + ' is no item';
      if (M.DR.traitSlotOf(it.slot, TS) !== M.DR.traitSlotOf(s.slot, TS)) return id + ': base ' + d.base + ' fills ' + it.slot + ', not ' + s.slot;
      const gid = M.G.OPEN_HALL_GROUNDS[d.ground] ? M.G.OPEN_HALL_GROUNDS[d.ground].hall : d.ground;
      const gl = M.D.DANGER_GROUNDS[gid].gearLevel;
      if (noPlain.has(s.slot)) {
        const rungs = Object.keys(M.SLOT).filter((x) => M.ITEMS[x] && M.ITEMS[x].slot === it.slot && M.ITEMS[x].iL <= gl).sort((a, b) => M.ITEMS[b].iL - M.ITEMS[a].iL);
        if (rungs[0] !== d.base) return id + ': a cape or jewel slot\'s base is the ladder\'s ' + rungs[0] + ' at ' + gl + ', not ' + d.base;
        continue;
      }
      const list = (M.DR.traitBasesOf(M.G.OPEN_GROUNDS[gid], TS, gl)[M.DR.traitSlotOf(s.slot, TS)] || []);
      const seat = s.best.seat;
      /* the scythe's, the javelin's and the grimoire's moves are taught by that weapon alone: the piece is one of it */
      const taught = s.move ? ((M.AB.ABILITIES[s.move] || {}).disciplines || [])[0] : it.discipline === 'spirit_blades' && s.best.seat === 'melee_dps' ? it.discipline : undefined;
      const kind = s.weapon === 'magic' ? 'weapon:magic:' + (OWN_WEAPONS.has(taught) ? taught : seat === 'healer' ? 'restoration' : 'destruction')
        : s.weapon ? 'weapon:' + s.weapon + ':' + (OWN_WEAPONS.has(taught) ? taught : '') : s.slot === 'shield' ? 'offhand:shield:' : 'armor:' + weight[M.ROLES.WEIGHT_FOR_ROLE[seat]];
      /* a Signature that is its own item (the Klub, whose look no plain weapon has) is that kind of weapon, at the item Level its ground names */
      if (d.base === id) { if (M.DR.kindOf(it) !== kind || it.iL !== (M.D.DANGER_GROUNDS[gid].named || {})[id]) return id + ': its own item is ' + M.DR.kindOf(it) + ' at ' + it.iL + ', not a ' + kind + ' at the Level its ground names'; continue; }
      const fit = list.filter((x) => M.DR.kindOf(M.ITEMS[x]) === kind);
      /* a ground that drops none of the kind (the Ash Gardens' weapons hold no scythe): the kind's own rung at the ground's item Level */
      if (!fit.length && OWN_WEAPONS.has(taught)) fit.push(...Object.keys(M.ITEMS).filter((x) => M.DR.kindOf(M.ITEMS[x]) === kind && M.ITEMS[x].iL === gl && M.FAM.some((f) => f.ids.includes(x))));
      if (fit.length !== 1 || fit[0] !== d.base) return id + ': the ' + seat + '\'s ' + kind + ' on ' + gid + ' at ' + gl + ' is ' + JSON.stringify(fit) + ', not ' + d.base;
    }
    if (read !== SETTLE_N) return 'CONTROL: ' + read + ' ground rows read';
    return null;
  },
  'SD-3': (M) => {
    const H = M.DH.DROP_HOURS.rarity.signature.everyHours;
    for (const gid of ['muster_barrows', 'hasks_ford', 'the_slake', 'pyre_field', 'krells_hold']) {
      const g = M.G.OPEN_GROUNDS[gid], k = M.DR.killsHeadHour(g), sh = M.DR.killShares(g);
      for (const mon of Object.keys(M.SR.homesOn(gid))) {
        const p = M.SR.killChance(g, mon);
        if (!(Math.abs(p * H * k * sh[mon] - 1) < 1e-9)) return gid + ' ' + mon + ': chance ' + p + ' x ' + H + ' h x ' + k + ' kills x share ' + sh[mon] + ' is not one';
      }
    }
    /* a row's own hours (the Klub's 10): `often` times the rarity's chance, which is that many hours at the ground's own kills; no other row has any */
    for (const [id, d] of Object.entries(M.SG.SIGNATURE_DROPS).filter(([, x]) => own(x, 'ground'))) {
      const h = Object.values(M.SR.homesOn(d.ground)).flat().find((x) => x.id === id), hours = d.hours || H;
      if (own(d, 'hours') !== (id === 'klappas_club') || !h || Math.abs(h.often * hours / H - 1) > 1e-9 || (id === 'klappas_club' && hours !== 10)) return id + ' drops ' + (h && h.often) + ' times as often as its rarity, its row says every ' + hours + ' h';
    }
    /* the hall: the key's hours over the Signature's */
    const kh = M.SR.keyHoursOf('krells_hold_hall');
    if (!(kh > 0) || Math.abs(M.SR.hallChance('krells_hold_hall') - kh / H) > 1e-12) return 'the hall chance ' + M.SR.hallChance('krells_hold_hall') + ' is not ' + kh + ' / ' + H;
    /* SAMPLED on the real roller: a hero alone at Muster's reference kills, its kills drawn by share, one given Signature (the Cairn Belt)
       found once in about H hours; four at the kill, a quarter of that each */
    const g = M.G.OPEN_GROUNDS.muster_barrows, k = M.DR.killsHeadHour(g), shares = Object.entries(M.DR.killShares(g));
    const drawKind = (rng) => { let x = rng.next(); for (const [m, s] of shares) { if ((x -= s) < 0) return m; } return shares[shares.length - 1][0]; };
    const sampleHours = (n, finds) => {
      const pick = M.rng.createRng(M.rng.hashSeed('sd3', n));
      const sg = M.SR.signatureSwing({ found: [] }, g, M.D.DANGER_GROUNDS.muster_barrows.refStep, (u) => M.rng.createRng(M.rng.hashSeed('sd3-hero', n, u)));
      const ids = Array.from({ length: n }, (_, i) => i + 1), present = ids.map((i) => ({ key: 'h' + i }));
      let kills = 0, got = 0;
      while (got < finds) {
        kills += 1;
        const kind = drawKind(pick);
        const seats = M.SR.signatureSeats(sg, {}, present, ids, kind, { units: [] }, null);
        for (const f of M.SR.rollSignatures(seats, kills, kills)) if (f.signature === 'cairn_belt' && f.key === 'h1') got += 1;
        if (sg.found.length > 64) sg.found.length = 0;
      }
      return kills / k / finds;
    };
    const alone = sampleHours(1, 400);
    if (Math.abs(alone / H - 1) > 0.12) return 'a hero alone found the Cairn Belt once in ' + alone.toFixed(1) + ' h, want about ' + H;
    const four = sampleHours(4, 150);
    if (Math.abs(four / (4 * H) - 1) > 0.2) return 'one of four at every kill found it once in ' + four.toFixed(1) + ' h, want about ' + 4 * H + ' (the split)';
    /* the Klub on the real roller, at its ground's own kills */
    { const kg = M.G.OPEN_GROUNDS.meadowbrook_thicket, kk = M.DR.killsHeadHour(kg), share = M.DR.killShares(kg)[M.SG.SIGNATURES.klappas_club.home.id];
      const sg = M.SR.signatureSwing({ found: [] }, kg, 1, (u) => M.rng.createRng(M.rng.hashSeed('sd3-klub', u)));
      let kills = 0, got = 0;
      while (got < 400) {
        kills += 1;
        for (const f of M.SR.rollSignatures(M.SR.signatureSeats(sg, {}, [{ key: 'h0' }], [1], M.SG.SIGNATURES.klappas_club.home.id, { units: [] }, null), kills, kills)) if (f.signature === 'klappas_club') got += 1;
        if (sg.found.length > 64) sg.found.length = 0;
      }
      const every = kills / share / kk / 400;
      if (Math.abs(every / 10 - 1) > 0.12) return 'a hero alone found the Klub once in ' + every.toFixed(1) + ' h, want about 10'; }
    return null;
  },
  'SD-4': async (M) => {
    const step = 570;
    const closed = await hunt(M, 'muster_barrows', 60, step, { windowMs: 600000 });
    const viewed = await hunt(M, 'muster_barrows', 60, step, { windowMs: 20000 });
    const none = await hunt(M, 'muster_barrows', 60, step, { roll: false });
    if (closed.found.length < 10) return 'CONTROL: ' + closed.found.length + ' Signatures found in 15 minutes on fast hours';
    if (new Set(closed.found.map((f) => f.key)).size < 2) return 'CONTROL: only one hero found any';
    const canon = (l) => JSON.stringify(l.map((f) => [f.key, f.signature, f.mon, f.kill, f.atMs, f.step, f.depth, f.base, f.iL]));
    if (canon(viewed.found) !== canon(closed.found)) return 'the Signatures moved with 20-second windows (the viewed door)';
    const homes = new Set(THE_DROPS.muster_barrows.map((n) => sigOfN(M, n).id));
    const seen = new Set();
    for (const f of closed.found) {
      const s = M.SG.SIGNATURES[f.signature], d = M.SG.SIGNATURE_DROPS[f.signature];
      if (!homes.has(f.signature)) return 'Muster dropped ' + f.signature + ', no Muster home';
      if (s.home.id !== f.mon || f.ground !== 'muster_barrows') return f.signature + ' dropped from ' + f.mon + ' on ' + f.ground;
      if (f.base !== d.base || f.iL !== M.ITEMS[d.base].iL || f.slot !== s.slot || f.rarity !== 'signature') return f.signature + ' as ' + JSON.stringify([f.base, f.iL, f.slot, f.rarity]);
      if (!(f.step >= step) || f.depth !== M.DR.depthOf('muster_barrows', f.step)) return f.signature + ' at step ' + f.step + ' depth ' + f.depth + ' (the four started at ' + step + ')';
      if (!Number.isInteger(f.kill) || f.kill === f.unit || !Number.isFinite(f.atMs)) return 'a piece without its kill or instant';
      const k = f.key + ':' + f.kill + ':' + f.atMs;
      if (seen.has(k)) return 'one kill made two Signatures for one hero';
      seen.add(k);
    }
    /* each hero on its OWN stream: the heroes at a kill draw apart, so a find is not every hero's at once */
    const byKill = {};
    for (const f of closed.found) byKill[f.kill + ':' + f.atMs] = (byKill[f.kill + ':' + f.atMs] || 0) + 1;
    if (Object.values(byKill).every((c) => c === FOUR.length)) return 'every find was the whole party\'s on one kill: the heroes drew one number';
    if (new Set(closed.found.map((f) => f.signature)).size < 3) return 'CONTROL: only ' + new Set(closed.found.map((f) => f.signature)).size + ' of Muster\'s homes dropped';
    /* the roll moves nothing else in the hunt */
    const rest = (x) => JSON.stringify({ items: x.r.items, xp: x.r.heroXp, members: x.r.members, kills: x.r.killsBy });
    if (rest(closed) !== rest(none)) return 'the Signature roll moved the hunt itself (a draw off its own streams, or a write it should not make)';
    /* and on a shallow hunt too: a roll on the kill's own stream shows only when two monsters fall in one swing, which 15 minutes that deep may hold once or not at all */
    const shallow = async (o) => rest(await hunt(M, 'muster_barrows', 60, 60, o));
    if (await shallow({}) !== await shallow({ roll: false })) return 'the Signature roll moved a shallow hunt (a draw off its own streams, or a write it should not make)';
    /* the Ford finds only the Ford's */
    const ford = await hunt(M, 'hasks_ford', 52, 560, { hours: 0.03 });
    const fordHomes = new Set(THE_DROPS.hasks_ford.map((n) => sigOfN(M, n).id));
    if (ford.found.length < 3) return 'CONTROL: the Ford found ' + ford.found.length;
    for (const f of ford.found) if (!fordHomes.has(f.signature) || f.ground !== 'hasks_ford') return 'Hask\'s Ford dropped ' + f.signature + ' (' + f.ground + ')';
    /* a ground with no home finds none */
    const P = await M.play();
    const sg = { found: [], hours: 0.0001 };
    P.run('mill_cellar', 3, ['tank'], { spanMs: 300000, secret: SECRET, signatureDrops: sg });
    if (sg.found.length) return 'the Mill Cellar dropped ' + JSON.stringify(sg.found[0]);
    return null;
  },
  'SD-5': async (M) => {
    const a = await hall(M, { left: (role, i) => i !== 1 });
    if (!(a.r.killsBy.lord_krell >= 1)) return 'CONTROL: Lord Krell did not fall (' + JSON.stringify(a.r.killsBy) + ')';
    const who = a.found.map((f) => f.key).sort();
    if (JSON.stringify(who) !== JSON.stringify(['00:tank', '02:mage', '03:healer'])) return 'the Wand went to ' + JSON.stringify(who) + ', want each hero with the day\'s prize, alone (the ranger took it today)';
    for (const f of a.found) {
      if (f.signature !== 'hall_fire_wand' || f.mon !== 'lord_krell' || f.ground !== 'krells_hold_hall' || f.step !== 0 || f.depth !== 1 || f.base !== 'yew_wand') return 'the hall found ' + JSON.stringify(f);
    }
    const b = await hall(M, { left: (role, i) => i !== 1, windowMs: 30000 });
    if (JSON.stringify(b.found) !== JSON.stringify(a.found)) return 'the hall\'s Wands moved with 30-second windows';
    const none = await hall(M, { left: () => false });
    if (none.found.length) return 'a hall with nobody\'s prize left dropped ' + none.found.length + ' Wand(s)';
    return null;
  },
  'SD-6': (M) => {
    const allowed = new Set(['src/core/signature-roll.js', 'src/core/combat-sim.js', 'src/core/hunt-rewards.js',
      'supabase/functions/hr-accrue/hunt-settle.js', 'supabase/functions/hr-accrue/accrue-hunt.js']);
    const PRELOAD = 'src/app/game-modules.js';
    const strip = (x) => x.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
    const walk = (abs, rel, out) => {
      if (!existsSync(abs)) return out;
      for (const e of readdirSync(abs)) {
        const a = join(abs, e), r = rel + '/' + e;
        if (statSync(a).isDirectory()) { if (e !== 'vendor') walk(a, r, out); } else if (/\.(m?js|ts)$/.test(e)) out.push([r, readFileSync(a, 'utf8')]);
      }
      return out;
    };
    const files = [...walk(join(M.root, 'src'), 'src', []), ...walk(join(M.root, 'supabase', 'functions'), 'supabase/functions', [])];
    if (files.length < 20) return 'CONTROL: ' + files.length + ' files read';
    for (const [rel, text] of files) {
      if (allowed.has(rel)) continue;
      const code = strip(text);
      if (/\bsignatureDrops\b/.test(code)) return rel + ' names signatureDrops: it hands the settle a Signature roll the server\'s switch did not';
      if (rel !== PRELOAD && rel !== 'src/core/hunt-rewards.js' && rel !== 'src/core/combat-sim.js' && /signature-roll\.js/.test(code)) return rel + ' imports the Signature roller';
    }
    if (!M.HS) return null;
    if (M.HS.signatureDropsOf({}) !== null || M.HS.signatureDropsOf({ signature_drops: 'true' }) !== null || M.HS.signatureDropsOf({ signature_drops: 1 }) !== null) return 'the edge hands a roll with the switch not true';
    const on = M.HS.signatureDropsOf({ signature_drops: true });
    if (!on || JSON.stringify(on) !== '{"found":[]}') return 'the edge hands a lit roll as ' + JSON.stringify(on) + ' (none of the Lab\'s dials)';
    /* the carry, in the land's words */
    const piece = { key: 'a:0', unit: 1, rarity: 'signature', signature: 'cairn_belt', slot: 'belt', base: 'mithril_belt', ground: 'muster_barrows', mon: 'cairn_wight', step: 570, depth: 6, iL: 60, kill: 9, atMs: 123 };
    const words = { rarity: 'signature', signature: 'cairn_belt', slot: 'belt', base: 'mithril_belt', ground: 'muster_barrows', mon: 'cairn_wight', step: 570, depth: 6, il: 60, at_ms: 123, kill: 9 };
    const alone = M.HS.traitsFor(null, 'a:0', { found: [piece] });
    if (JSON.stringify(alone) !== JSON.stringify({ found: [words], pity: {} })) return 'a Signature-only window carries ' + JSON.stringify(alone);
    if (M.HS.traitsFor(null, 'b:0', { found: [piece] }) !== null) return 'another hero carries the piece';
    const withTraits = M.HS.traitsFor({ found: [], pity: { 'a:0': { rare: 3 } }, start: { 'a:0': { rare: 3, very_rare: 0 } } }, 'a:0', { found: [piece] });
    if (!withTraits || JSON.stringify(withTraits.found) !== JSON.stringify([words]) || withTraits.pity.rare !== 3) return 'a window with the Trait roll carries ' + JSON.stringify(withTraits);
    return null;
  },
  'SD-7': async (M) => {
    /* the Traits at 0.02 h: at 0.05 the sample was 8 Traits, and 3 once the company flame's regen moved the fight (a control, not a rate) */
    const both = await hunt(M, 'muster_barrows', 60, 570, { traits: true, hours: 0.03, traitHours: 0.02 });
    const traitsOnly = await hunt(M, 'muster_barrows', 60, 570, { traits: true, roll: false, traitHours: 0.02 });
    if (both.traits.length < 5 || both.found.length < 5) return 'CONTROL: ' + both.traits.length + ' Traits and ' + both.found.length + ' Signatures found';
    const kills = new Set(both.traits.map((t) => t.key + ':' + t.kill + ':' + t.atMs));
    for (const f of both.found) if (kills.has(f.key + ':' + f.kill + ':' + f.atMs)) return f.key + ' found a Trait and a Signature on one kill';
    const canon = (l) => JSON.stringify(l.map((t) => [t.key, t.kill, t.atMs, t.slot, t.base, t.traits]));
    if (canon(both.traits) !== canon(traitsOnly.traits)) return 'the Trait finds moved with the Signature roll beside them';
    return null;
  },
  'SD-8': (M) => {
    const TS = M.GS.GEAR_STEPS.traitSlots;
    const noPlain = new Set(Object.keys(M.LADDERS.TRAIT_LADDER));
    const weight = { plate: 'plate', heavy: 'plate', medium: 'leather', light: 'cloth' };
    const H = M.DH.DROP_HOURS.rarity.signature.everyHours;
    const keyOf = (lock) => M.CH.HEARTH_CHEST_KEYS.find((k) => k.id === lock) || null;
    let read = 0;
    for (const [id, d] of Object.entries(M.SG.SIGNATURE_DROPS)) {
      if (!own(d, 'chest')) continue;
      read += 1;
      const s = M.SG.SIGNATURES[id], it = M.ITEMS[d.base], k = keyOf(d.chest);
      if (!k) return id + ': the ' + d.chest + ' lock is no key row';
      if (!it) return id + ': base ' + d.base + ' is no item';
      if (M.DR.traitSlotOf(it.slot, TS) !== M.DR.traitSlotOf(s.slot, TS)) return id + ': base ' + d.base + ' fills ' + it.slot + ', not ' + s.slot;
      if (it.tier !== k.weaponTier) return id + ': base ' + d.base + ' is tier ' + it.tier + ', the ' + d.chest + ' key\'s weapons are tier ' + k.weaponTier;
      const fit = noPlain.has(s.slot)
        ? Object.keys(M.SLOT).filter((x) => M.ITEMS[x] && M.ITEMS[x].slot === it.slot && M.ITEMS[x].tier === k.weaponTier)
        /* (a cut, src/data/gear-cuts.js, is its base piece in another shape: the base is the tier's piece) */
        : Object.keys(M.ITEMS).filter((x) => M.ITEMS[x].slot === it.slot && M.ITEMS[x].tier === k.weaponTier && !M.ITEMS[x].cutOf && !/^banded_/.test(x)   // a banded piece is the Shop's step, never a Chest base
            && M.DR.kindOf(M.ITEMS[x]) === 'armor:' + weight[M.ROLES.WEIGHT_FOR_ROLE[s.best.seat]]);
      if (fit.length !== 1 || fit[0] !== d.base) return id + ': the ' + s.best.seat + '\'s ' + s.slot + ' of tier ' + k.weaponTier + ' is ' + JSON.stringify(fit) + ', not ' + d.base;
    }
    if (read !== 3) return 'CONTROL: ' + read + ' Chest rows read';
    /* THE RATE: a key is a week of the free hunting day over the family's opens; each Signature at those hours over the Signature's */
    const homes = M.CHS.chestHomes();
    for (const lock of ['bronze', 'gold']) {
      const k = keyOf(lock), f = M.CH.KEY_FAMILIES[k.family];
      const kh = (7 * M.HSS.STAMINA_MAX_MS.free) / 3600000 / f.opensPerWeek;
      if (Math.abs(M.CHS.lockKeyHours(lock) - kh) > 1e-9 || Math.abs(kh - 70 / 6) > 1e-9) return 'the ' + lock + ' key is worth ' + M.CHS.lockKeyHours(lock) + ' h, want 7 x 10 h / 6';
      for (const h of homes[lock] || []) {
        const p = h.ppm / 1e6;
        const hoursPerFind = (7 * M.HSS.STAMINA_MAX_MS.free / 3600000) / (f.opensPerWeek * p);
        if (Math.abs(hoursPerFind / H - 1) > 1e-4) return h.id + ' on the ' + lock + ' lock is found once in ' + hoursPerFind.toFixed(2) + ' h of a hero opening the week, want ' + H;
      }
      if ((homes[lock] || []).reduce((a, h) => a + h.ppm, 0) > 1e6) return 'the ' + lock + ' lock\'s Signatures add past a sure thing';
    }
    for (const lock of ['silver', 'platinum']) if ((homes[lock] || []).length) return 'the ' + lock + ' lock prices ' + JSON.stringify(homes[lock]);
    return null;
  },
};

/* one declaration a line (tests/mutant-anchors.mjs resolves a file constant by its own line) */
const RL = 'src/core/signature-roll.js';
const RC = 'src/core/signature-chance.js';
const HR = 'src/core/hunt-rewards.js';
const CS = 'src/core/combat-sim.js';
const SGF = 'src/data/signatures.js';
const CSF = 'src/core/chest-signatures.js';
const HSF = 'supabase/functions/hr-accrue/hunt-settle.js';
const mutants = [
  { name: 'Signatures switched back off', case: 'SD-1', edits: [[SGF, '  live: true,', '  live: false,']] },
  { name: 'a staged ground rolls its homes', case: 'SD-1', edits: [[RC, '  if (!own(OPEN_GROUNDS, groundId) && !own(OPEN_HALL_GROUNDS, groundId)) return {};\n', '']] },
  { name: 'a home rolls on every ground', case: 'SD-1', edits: [[RC, "    if (!d || d.ground !== groundId || !s ||", '    if (!d || !s ||']] },
  { name: 'the Hearth Mason\'s Cloak drops', case: 'SD-1', edits: [[SGF, "  /* the Tower's Hearth Chest, by lock (each base the key's own tier) */", "  hearth_masons_cloak: drop('muster_barrows', 'warband_bulwark'),\n  /* the Tower's Hearth Chest, by lock (each base the key's own tier) */"]] },
  { name: 'the Hearth Mason\'s Cloak on the Platinum lock', case: 'SD-1', edits: [[SGF, "  lychgate_leggings: Object.freeze({ chest: 'gold', base: 'archmage_pants' }),", "  lychgate_leggings: Object.freeze({ chest: 'gold', base: 'archmage_pants' }),\n  hearth_masons_cloak: Object.freeze({ chest: 'platinum', base: 'dawnlit_mantle' }),"]] },
  { name: 'a Chest row loses its base', case: 'SD-1', edits: [[SGF, "  lamplighters_robe: Object.freeze({ chest: 'bronze', base: 'adept_body' }),", "  lamplighters_robe: Object.freeze({ chest: 'bronze' }),"]] },
  { name: 'a Chest base a tier off its key', case: 'SD-8', edits: [[SGF, "  lychgate_leggings: Object.freeze({ chest: 'gold', base: 'archmage_pants' }),", "  lychgate_leggings: Object.freeze({ chest: 'gold', base: 'sorcerer_pants' }),"]] },
  { name: 'a Chest base of the wrong weight', case: 'SD-8', edits: [[SGF, "  lamplighters_robe: Object.freeze({ chest: 'bronze', base: 'adept_body' }),", "  lamplighters_robe: Object.freeze({ chest: 'bronze', base: 'iron_platebody' }),"]] },
  { name: 'a key is worth the Premium day', case: 'SD-8', edits: [[CSF, '(WEEK_DAYS * STAMINA_MAX_MS.free)', '(WEEK_DAYS * STAMINA_MAX_MS.premium)']] },
  { name: 'the Chest prices a Signature at its hours alone', case: 'SD-8', edits: [[CSF, 'return kh && hours > 0 ? Math.min(1, kh / hours) : null;', 'return kh && hours > 0 ? Math.min(1, 1 / hours) : null;']] },
  { name: 'the Blade homed on a knight no ground spawns', case: 'SD-1', edits: [[SGF, "home: { kind: 'monster', id: 'muster_knight' }", "home: { kind: 'monster', id: 'barrow_knight' }"]] },
  { name: 'a base of the wrong armor class', case: 'SD-2', edits: [[SGF, "  cairn_belt: drop('muster_barrows', 'mithril_belt'),", "  cairn_belt: drop('muster_barrows', 'snakeskin_belt'),"]] },
  { name: 'the Klub drops at the rarity\'s own hours', case: 'SD-3', edits: [['src/core/signature-roll.js', 'chance * (h.often || 1)', 'chance']] },
  { name: 'the Klub\'s row loses its hours', case: 'SD-3', edits: [[SGF, "drop('meadowbrook_thicket', 'klappas_club', 10)", "drop('meadowbrook_thicket', 'klappas_club')"]] },
  { name: 'a made slot a tier low', case: 'SD-2', edits: [[SGF, "  stokers_ring: drop('pyre_field', 'ruby_signet'),", "  stokers_ring: drop('pyre_field', 'seam_jasper_band'),"]] },
  { name: 'the chance ignores the monster\'s share', case: 'SD-3', edits: [[RC, '? chanceOf(hours, k * share) : null;', '? chanceOf(hours, k) : null;']] },
  { name: 'the roll is not split over the heroes', case: 'SD-3', edits: [[RL, 'const p = (sg.chance[kind] / (among && !sg.hall ? among(seats.by, id) : seats.n)) * ', 'const p = sg.chance[kind] * ']] },
  { name: 'the hall rolls at the Signature\'s hours alone', case: 'SD-3', edits: [[RL, '? Math.min(1, k / hours) : null;', '? Math.min(1, 1 / hours) : null;']] },
  { name: 'the roll draws on the kill\'s r stream', case: 'SD-4', edits: [[HR, '  const named = sig ? rollSignatures(sig, monId, atMs, whole, finds, among) : [];', '  const named = [];\n  if (sig) { sig.sg.rngOf = () => ctx.rng; rollSignatures(sig, monId, atMs, whole, finds); }']] },
  { name: 'each hero rolls on one shared stream', case: 'SD-4', edits: [[CS, "(u) => createRng(seedOf(ctx, 'n:' + u, sw))", "(u) => createRng(seedOf(ctx, 'n:0', sw))"]] },
  { name: 'the piece forgets its depth', case: 'SD-4', edits: [[RL, 'return { hall, homes, chance, depth: hall ? 1 : depthOf(ground.id, step) };', 'return { hall, homes, chance, depth: 1 };']] },
  { name: 'the piece forgets its kill', case: 'SD-4', edits: [[HR, '  const named = sig ? rollSignatures(sig, monId, atMs, whole, finds, among) : [];', '  const named = [];\n  if (sig) rollSignatures(sig, undefined, atMs, whole, finds);']] },
  { name: 'the hall rolls for every hero there', case: 'SD-5', edits: [[RL, 'const by = ids.filter((id, i) => present[i].prizeLeft === true);', 'const by = ids;']] },
  { name: 'the seats are read after the prize is taken', case: 'SD-5', edits: [[HR, '  const sig = ctx.sg ? signatureSeats(ctx.sg, ctx, present, ids, kind, world, ctx.traitDrops || null) : null;\n', ''], [HR, '  const named = sig ? rollSignatures(sig, monId, atMs, whole, finds, among) : [];', '  const sig = ctx.sg ? signatureSeats(ctx.sg, ctx, present, ids, kind, world, ctx.traitDrops || null) : null;\n  const named = [];\n  if (sig) rollSignatures(sig, monId, atMs, whole, finds);']] },
  { name: 'the hall split over the heroes there', case: 'SD-5', edits: [[RL, 'return by.length ? { sg, kind, by, n: 1, present, ids, finds, mark } : null;', 'return by.length ? { sg, kind, by, n: ids.length, present, ids, finds, mark } : null;']] },
  { name: 'the edge hands a roll on a truthy switch', case: 'SD-6', also: ['supabase/functions/hr-accrue'], edits: [[HSF, '  if (!inst || inst.signature_drops !== true) return null;', '  if (!inst || !inst.signature_drops) return null;']] },
  { name: 'the edge drops the Signatures it found', case: 'SD-6', also: ['supabase/functions/hr-accrue'], edits: [[HSF, '  const named = sigs ? sigs.found', '  const named = false ? sigs.found']] },
  { name: 'the edge hands the roll the Lab\'s hours', case: 'SD-6', also: ['supabase/functions/hr-accrue'], edits: [[HSF, '  return { found: [] };', '  return { found: [], hours: 1 };']] },
  { name: 'another module names the roll', case: 'SD-6', edits: [['src/core/action-rules.js', 'export const SEED_DOMAIN =', 'export const signatureDrops = null;\nexport const SEED_DOMAIN =']] },
  { name: 'a Trait finder rolls a Signature too', case: 'SD-7', edits: [[RL, '    if (!m || traitKeys.has(m.key)) continue;', '    if (!m) continue;']] },
];

const R = makeReport('signature-drop');
if (!inMutantBatch()) {
  const M0 = await load(ROOT);
  for (const [cn, fn] of Object.entries(cases)) {
    let why = null;
    const t = Date.now();
    try { why = await fn(M0); } catch (e) { why = 'threw ' + (e && e.stack || e); }
    R.ok(!why, cn + ': ' + why);
    if (!why) console.log('  ✓ ' + cn + ' (' + (Date.now() - t) + ' ms)');
  }
}
if (!process.argv.includes('--no-mutants')) {
  for (const mu of mutants) if (!cases[mu.case]) R.ok(false, 'mutant "' + mu.name + '" names no case ' + mu.case);
  const named = mutants.filter((mu) => cases[mu.case]);
  const whys = await judgeMutants(named, async (mu) => {
    const p = plant(mu.edits, ['supabase/functions/hr-accrue', 'tests/hunt-core/fixtures', 'tools/lib', ...(mu.also || [])].filter((v, i, a) => a.indexOf(v) === i));
    try { return await cases[mu.case](await load(p.root)); } finally { p.done(); }
  });
  named.forEach((mu, i) => {
    if (process.env.SD_WHY) console.log('  mutant "' + mu.name + '" -> ' + String(whys[i]).slice(0, 160));
    R.ok(caughtBy(whys[i]), 'mutant "' + mu.name + '" was NOT caught by ' + mu.case + missWhy(whys[i]));
  });
}
if (!R.fails.length) console.log('  ' + Object.keys(cases).length + ' cases' + (process.argv.includes('--no-mutants') ? '' : ', ' + mutants.length + ' mutants caught'));
R.finish();
