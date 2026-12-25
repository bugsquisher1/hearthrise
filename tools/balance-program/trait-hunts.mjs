// ════════════════════════════════════════════════════════════════════════
// tools/balance-program/trait-hunts.mjs — WHAT ONE TRAIT IS WORTH ON WHOLE HUNTS, AT LEVELS 97 TO 200 (the eight Traits that act, 2026-12-24)
//
// Each cell is a ground and a four of heroes in the gear their Level wears. The same hunts (same seeds) are played with nobody wearing a Trait, then with
// one Trait at rank III on one seat, so every difference is that Trait's. The old Traits in BENCH are the yardstick.
// The start step is the deepest of a short ladder where the plain four has no fall in half an hour.
//
//   node tools/balance-program/trait-hunts.mjs --ground krells_hold [--parties axes,scythe] [--seeds 4] [--hours 1] [--out FILE]
//   ... --one PARTY --out FILE --stack a,b [--under N] [--only4 1]    a Trait on 2 and 4 heroes on Bold, at Depth, the party N Levels short; --imbues 1    each imbuement on all four
//   node tools/balance-program/trait-hunts.mjs --read DIR        every FILE of a run as one table
//
// A MEASUREMENT, never a gate. Runs the real settle (tests/hunt-core/fixtures/play-ground.mjs).
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
export const GROUNDS = Object.freeze({ krells_hold: 97, the_tanyards: 110, cobalt_delvings: 145, catacomb_flooded_wing: 165, gallowgate: 200 });
/* seat: [role, the ladder its weapon is of] */
export const PARTIES = Object.freeze({
  axes: [['tank', 'sword'], ['melee_dps', 'hatchets'], ['ranger', 'bow'], ['healer', 'staff']],
  scythe: [['tank', 'sword'], ['melee_dps', 'scythe'], ['mage', 'wand'], ['healer', 'staff']],
  offtanks: [['melee_dps', 'scythe'], ['skirmisher', 'javelin'], ['mage', 'wand'], ['healer', 'staff']],
  crossbow: [['tank', 'sword'], ['ranger', 'crossbow'], ['mage', 'grimoire'], ['healer', 'staff']],
});
const FRONT = ['tank', 'melee_dps', 'skirmisher'];
const TRIES = Object.freeze({ wide_embers: ['mage', 'melee_dps', 'tank'], lingering_wounds: ['melee_dps', 'ranger', 'skirmisher'], haul_in: ['tank', 'melee_dps'],
  shoulder_to_shoulder: FRONT, reciprocity: ['healer'], brimful: ['tank', 'melee_dps', 'healer'], crust_of_ice: FRONT.concat('ranger', 'mage'), spare_bolt: ['ranger'] });
const BENCH = Object.freeze({ packed_ice: ['tank', 'melee_dps'], seam_sense: ['melee_dps', 'ranger', 'mage'], short_drop: ['melee_dps', 'mage'] });

async function play(ground, party) {
  const { loadPlay } = await import('../../tests/hunt-core/fixtures/play-ground.mjs');
  const { ITEMS } = await import('../../src/data/items.js'), { TRAITS } = await import('../../src/data/gear-steps.js');
  const P = await loadPlay(ROOT), L = GROUNDS[ground] - Number(arg('under', 0)), four = PARTIES[party], roles = four.map(([r]) => r);
  const tier = L >= 150 ? 8 : L >= 130 ? 7 : L >= 110 ? 6 : 5;
  const wood = ['', 'oak', 'willow', 'maple', 'yew', 'runewood', 'duskwood', 'juniper', 'rowan'][tier], metal = ['', 'iron', 'steel', 'mithril', 'rune', 'ember', 'dawn', 'cobalt', 'wolfram'][tier];
  const need = L >= 150 ? 150 : L >= 130 ? 130 : L >= 110 ? 110 : 90;
  const has = (id) => { if (!ITEMS[id]) throw new Error('no item ' + id); return id; };
  /* the plain ladder piece of a slot in an armour weight at this Level */
  const piece = (slot, weight) => { const got = Object.keys(ITEMS).filter((id) => { const it = ITEMS[id]; return it.slot === slot && (it.reqLv || 1) === need && it.armourClass === weight && !/_(reinforced|fitted|fine)$/.test(id) && !/s_/.test(id); }).sort((a, b) => a.length - b.length || (a < b ? -1 : 1)); if (!got.length) throw new Error('no ' + weight + ' ' + slot + ' at ' + need); return got[0]; };
  const WEIGHT = { tank: 'plate', melee_dps: 'plate', skirmisher: 'leather', ranger: 'leather', mage: 'cloth', healer: 'cloth' };
  const hand = (kind) => Object.keys(ITEMS).filter((id) => ITEMS[id].slot === 'shield' && ITEMS[id].offhand === kind && (ITEMS[id].reqLv || 1) <= L && !/_(reinforced|fitted|fine)$/.test(id)).sort((a, b) => (ITEMS[b].reqLv || 1) - (ITEMS[a].reqLv || 1) || a.length - b.length || (a < b ? -1 : 1))[0];
  const equip = (role, i) => {
    const w = four[i][1], out = { weapon: has(['sword', 'hatchets', 'scythe', 'javelin'].includes(w) ? metal + '_' + w : wood + '_' + w) };
    for (const s of ['helmet', 'body', 'pants', 'boots', 'gloves', 'belt']) out[s] = piece(s, WEIGHT[role]);
    if (role === 'tank' || role === 'skirmisher') out.shield = hand('shield');
    if (w === 'wand') out.shield = has(hand('spellbook') || hand('book'));
    if (w === 'bow') out.ammo = L >= 110 ? 'dawnpoint_arrows' : 'emberhead_arrows';
    if (w === 'crossbow') out.ammo = L >= 110 ? 'dawnpoint_bolts' : 'emberhead_bolts';
    return out;
  };
  const worn = roles.map((r, i) => equip(r, i));
  const { imbueBandOf: bandOf } = await import('../../src/data/imbue-rules.js');
  const hours = Number(arg('hours', 1)), seeds = Number(arg('seeds', 4));
  const one = (danger, seed, trait, seat, spanMs, wear = null) => {
    const acts = {}; let shield2 = 0, dealt = 0, taken = 0;
    const r = P.run(ground, L, roles, { spanMs, secret: String(-4611686018427387904n + BigInt(seed) * 7919n), equipment: (role, i) => worn[i], gold: 100000000,
      bag: (role, i) => (worn[i].ammo ? { [worn[i].ammo]: { loaded: 200000 } } : {}), options: (role) => ({ risk: 'steady', danger, ...(role === 'skirmisher' ? { row: 'front' } : {}) }),
      ...(trait ? { traits: (role, i) => (i === seat ? [{ id: trait, rank: 3 }] : null) } : {}),
      ...(wear ? { wornImbues: () => wear.map((id) => ({ id, band: bandOf(id), msLeft: 72000000 })) } : {}),
      onWindow: (o) => { for (const e of o.events || []) { if (!e) continue; if (e.type === 'dmg' && e.amount > 0) { if (e.t >= 1 && e.t <= roles.length) taken += e.amount; else dealt += e.amount; } const ids = (typeof e.tr === 'string' ? e.tr.split(',') : []).concat(e.type === 'heal' ? [e.ability] : []); for (const id of ids) if (id === trait) { acts[e.type] = (acts[e.type] || 0) + 1; if (e.type === 'shield') shield2 += Number(e.amount) || 0; } } } });
    return { xp: r.totals.levelXp, kills: r.totals.kills, falls: r.totals.falls, store: r.totals.store, ended: r.totals.ended.length, acts, shield: shield2, dealt, taken };
  };
  /* THE HIGH END (--stack a,b): Bold, which never breaks off, from the ground's deepest step; the Trait at rank III on the first 0, 2 and 4 seats. How deep it holds and how often a hero falls */
  if (arg('stack')) {
    const { DANGER_GROUNDS } = await import('../../src/data/danger.js'), top = DANGER_GROUNDS[ground].topStep, rows = [];
    for (const [trait, n] of [[null, 0], ...arg('stack').split(',').flatMap((t) => (arg('only4') ? [[t, 4]] : [[t, 2], [t, 4]]))]) {
      const o = { trait, seat: n + ' heroes', xp: 0, kills: 0, falls: 0, store: 0, ended: 0, shield: 0, dealt: 0, taken: 0, steps: [], acts: {} };
      for (let k = 1; k <= seeds; k++) {
        const r = P.run(ground, L, roles, { spanMs: hours * 3600000, secret: String(-4611686018427387904n + BigInt(k) * 7919n), equipment: (role, i) => worn[i], gold: 100000000,
          bag: (role, i) => (worn[i].ammo ? { [worn[i].ammo]: { loaded: 200000 } } : {}), options: (role) => ({ risk: 'bold', danger: top, ...(role === 'skirmisher' ? { row: 'front' } : {}) }),
          ...(trait ? { traits: (role, i) => (i < n ? [{ id: trait, rank: 3 }] : null) } : {}),
          onWindow: (w) => { for (const e of w.events || []) { if (!e) continue; if (e.type === 'danger' && Number.isInteger(e.step)) o.steps.push(e.step - top); if (e.type === 'dmg' && e.amount > 0) o[e.t >= 1 && e.t <= roles.length ? 'taken' : 'dealt'] += e.amount; } } });
        o.xp += r.totals.levelXp; o.kills += r.totals.kills; o.falls += r.totals.falls; o.store += r.totals.store; o.ended += r.totals.ended.length;
      }
      const st = o.steps.sort((a, b) => a - b); rows.push({ ...o, steps: undefined, pulls: st.length, mean: st.reduce((a, b) => a + b, 0) / (st.length || 1), p90: st[Math.floor(st.length * 0.9)], max: st[st.length - 1] });
      const w = rows[rows.length - 1], b = rows[0]; console.log([ground, party, trait || 'plain', n, 'falls ' + w.falls, 'pulls ' + w.pulls, 'step past top mean ' + w.mean.toFixed(1) + ' p90 ' + w.p90 + ' max ' + w.max, 'xp ' + ((w.xp / b.xp - 1) * 100).toFixed(1) + '%', 'taken/dealt ' + (((w.taken / w.dealt) / (b.taken / b.dealt) - 1) * 100).toFixed(1) + '%', 'ended ' + w.ended].join(' | '));
    }
    return { ground, party, L, start: top, seeds, hours, worn, rows };
  }
  let start = null;
  for (let d = L * 10 + 500; d >= Math.max(10, L * 10 - 500); d -= 50) { const r = one(d, 99, null, 0, 1800000); if (!r.falls && !r.ended && r.kills > 0) { start = d; break; } }
  if (start === null) return { ground, party, L, worn, start, rows: [], note: 'no step without a fall' };
  const all = (trait, seat) => Array.from({ length: seeds }, (_, k) => one(start, k + 1, trait, seat, hours * 3600000));
  const sum = (rs) => { const o = { xp: 0, kills: 0, falls: 0, store: 0, ended: 0, shield: 0, dealt: 0, taken: 0, acts: {} }; for (const r of rs) { for (const k of ['xp', 'kills', 'falls', 'store', 'ended', 'shield', 'dealt', 'taken']) o[k] += r[k]; for (const k in r.acts) o.acts[k] = (o.acts[k] || 0) + r.acts[k]; } return { ...o, xpBySeed: rs.map((r) => r.xp) }; };
  const rows = [{ trait: null, ...sum(all(null, 0)) }];
  /* --imbues: the four all wearing one imbuement at its best size, then a full set of three */
  if (arg('imbues')) {
    for (const wear of [['human_slayer_3'], ['undead_slayer_3'], ['elemental_slayer_3'], ['might_3'], ['iron_ward_3'], ['fire_ward_2'], ['life_leech_3'], ['full_belly_3'], ['thrift_3'], ['might_3', 'iron_ward_3', 'life_leech_3']]) {
      rows.push({ trait: wear.join('+'), seat: 'all four', ...sum(Array.from({ length: seeds }, (_, k) => one(start, k + 1, null, 0, hours * 3600000, wear))) });
    }
    return { ground, party, L, start, seeds, hours, worn, rows };
  }
  for (const [trait, seats] of [...Object.entries(TRIES), ...Object.entries(BENCH)].filter(([t]) => !arg('traits') || arg('traits').split(',').includes(t))) {
    if (!TRAITS[trait]) throw new Error('no Trait ' + trait);
    roles.forEach((r, seat) => { if (seats.includes(r)) rows.push({ trait, seat: four[seat][1], ...sum(all(trait, seat)) }); });
  }
  return { ground, party, L, start, seeds, hours, worn, rows };
}

function table(docs) {
  const pct = (a, b) => (b ? ((a / b - 1) * 100).toFixed(1) + '%' : '-');
  const by = {};
  for (const d of docs) {
    console.log('\n' + d.ground + ' L' + d.L + ' ' + d.party + ' step ' + d.start + (d.note ? ' ' + d.note : ''));
    const b = d.rows[0]; if (!b) continue;
    console.log('  plain: xp ' + b.xp + ' kills ' + b.kills + ' falls ' + b.falls + ' store ' + b.store);
    for (const r of d.rows.slice(1)) {
      console.log('  ' + (r.trait + ' on ' + r.seat).padEnd(34) + ' xp ' + pct(r.xp, b.xp).padStart(7) + '  kills ' + pct(r.kills, b.kills).padStart(7) + '  dealt ' + pct(r.dealt, b.dealt) + '  taken/xp ' + pct(r.taken / r.xp, b.taken / b.xp) + '  falls ' + (r.falls - b.falls) + '  store ' + pct(r.store, b.store) + '  acts ' + JSON.stringify(r.acts) + (r.shield ? ' shield ' + r.shield : ''));
      (by[r.trait + ' on ' + r.seat] = by[r.trait + ' on ' + r.seat] || []).push([r.kills / b.kills - 1, r.falls - b.falls, r.store / b.store - 1]);
    }
  }
  console.log('\nMEAN OVER CELLS'); for (const [k, v] of Object.entries(by)) { const m = (i) => v.reduce((a, x) => a + x[i], 0) / v.length; console.log('  ' + k.padEnd(34) + ' cells ' + v.length + '  kills ' + (m(0) * 100).toFixed(1) + '%  falls ' + m(1).toFixed(1) + '  store ' + (m(2) * 100).toFixed(1) + '%'); }
}

if (arg('read')) table(readdirSync(arg('read'), { recursive: true }).filter((f) => String(f).endsWith('.json')).flatMap((f) => JSON.parse(readFileSync(join(arg('read'), String(f)), 'utf8'))));
else if (arg('one')) writeFileSync(arg('out'), JSON.stringify([await play(arg('ground'), arg('one'))]));
else {
  const g = arg('ground'), ps = (arg('parties') || Object.keys(PARTIES).join()).split(',');
  const codes = await Promise.all(ps.map((p) => new Promise((ok) => spawn(process.execPath, [fileURLToPath(import.meta.url), '--ground', g, '--one', p, '--seeds', arg('seeds', '4'), '--hours', arg('hours', '1'), '--out', (arg('out') || 'trait-hunts') + '-' + g + '-' + p + '.json'], { stdio: 'inherit' }).on('exit', ok))));
  table(ps.filter((_, i) => codes[i] === 0).flatMap((p) => JSON.parse(readFileSync((arg('out') || 'trait-hunts') + '-' + g + '-' + p + '.json', 'utf8'))));
  process.exit(codes.some((c) => c) ? 1 : 0);
}
