// tests/hunt-core/signature-ultimates.mjs — A SIGNATURE KEEPS WORKING BESIDE THE ULTIMATE THAT BLOCKS ITS ABILITY (Tyler, 2026-12-30, after Andy's Pikeman's
// Gauntlets did nothing beside Give It Back; src/data/signatures.js `ultimates`, src/data/abilities.js standsFor, reactions.js runOne). Run by run-all.mjs.
//
//   gauntlets   Give It Back's own hits make Power Strike ready, its cast does not; the next Power Strike lands double and takes 3 s off Give It Back;
//               a Flame Strike takes 3 s off Battering Ram, never all of it, and readies no Power Strike there
//   swords      the Blade shields on Battering Ram; the Saber halves the next blow of what stands beside its hero as Give It Back starts, of nothing farther off
//   idols       the Idol's Emboldened on Give It Back and One for Each; the Wreath heals the party on Nothing Wasted, Loose Binding and Back From the Page
//   mail        no Ultimate casts a shield: Get Behind Me, Breaking Wave and Turned to a Toad guard the party member with the lowest health for 16 s
//   club        Hammerfall on three readies four double blows, on two it does not; Twice the Size and Topple ready it as they are used; Quake Line still does not
//   ring        an Ice rune spell raises the next Give It Back by 45%, every blow it keeps, and is spent on it
//   pennies     Not Yet under 60% health, cast or started by a killing blow, and Harvest Supper, halve the next three blows of what stands beside the hero
//   others      Greened Bracers on Nothing Wasted, Flesher's Strop on Crossed Out, The Gatekeeper's Answer under Thrown Back, Provost's Longbow on its three
//   once        an Ultimate starts a Signature's rule once, never beside a Talent's or a bar rule's reading of the name (isMove knows no Ultimate)
import { suiteH4 } from './fixtures/h4.js';
import { facing, holds, of } from './fixtures/ultimates.js';

const RX = 'src/core/hunt/reactions.js', AB = 'src/data/abilities.js', SG = 'src/data/signatures.js', SR = 'src/core/hunt/signature-rules.js';
/* hero `arm` of `role` that wears `id`, facing `mons`; x.use(move, target) casts one and lets its Signature answer, x.go(ms) lets the time pass with nobody casting */
const worn = async (M, id, arm, role, mons, reach = 2) => {
  const S = await of(M, SR), R = await of(M, RX), x = await facing(M, mons, { role, arm }, reach);
  S.syncSignature(x.h, { wornSignature: id });
  x.h.maxHp = Math.max(x.h.maxHp, x.h.hp);
  x.answer = () => { x.inst.atMs = x.sc.atMs; x.inst.reactors = null; R.drainReactions(x.inst, x.sc); };
  x.use = (move, t) => { x.inst.atMs = x.sc.atMs; x.h.mana = x.h.maxMana; x.inst.reactors = null; x.fire(move, t || x.mons[0]); x.answer(); };
  x.go = (ms) => x.step(ms, x.answer);
  x.cools = (move, ms) => { x.h.cds = { ...(x.h.cds || {}), [move]: x.sc.atMs + ms }; };
  x.left = (move) => Math.max(0, ((x.h.cds || {})[move] || 0) - x.sc.atMs);
  return x;
};
const PACK = [{ x: 13, y: 3 }, { x: 13, y: 4 }, { x: 13, y: 2 }], TWO = PACK.slice(0, 2);
const count = (u, id) => (u.statuses || []).filter((s) => s.s === id && s.left > 0).length;
const guard = (u) => (u.statuses || []).find((s) => s.s === 'guarded' && s.left > 0);

const cases = {
  gauntlets: async (M) => {
    const x = await worn(M, 'pikemans_gauntlets', 'shield', 'tank', PACK); x.cools('power_strike', 20000); x.use('give_it_back', x.h);
    if (x.left('power_strike') !== 20000) return 'Power Strike is ready as Give It Back starts';
    x.go(8200); if (x.left('power_strike') !== 0) return 'Give It Back has hit and Power Strike waits ' + x.left('power_strike');
    const y = await worn(M, 'pikemans_gauntlets', 'shield', 'tank', PACK); y.cools('battering_ram', 30000); y.use('flame_strike');
    if (y.left('battering_ram') !== 27000) return 'a Flame Strike leaves Battering Ram ' + y.left('battering_ram');
    y.use('flame_strike'); y.use('rime_strike'); if (y.left('battering_ram') !== 21000) return 'three leave it ' + y.left('battering_ram');
    if (!holds(x.h, 'drilled')) return 'Give It Back has hit and the next Power Strike is plain';
    x.cools('give_it_back', 30000); x.use('power_strike'); if (holds(x.h, 'drilled') || x.left('give_it_back') !== 27000) return 'a Power Strike leaves Give It Back ' + x.left('give_it_back');
    for (const [bar, want] of [[['flame_strike', 'battering_ram'], false], [['flame_strike', 'power_strike'], true]]) {
      const z = await worn(M, 'pikemans_gauntlets', 'shield', 'tank', PACK); z.inst.heroes[z.h.id].slots = bar.map((id) => ({ kind: 'ability', slot: { action: { type: 'ability', id }, conditions: [], join: 'and' } }));
      z.use('flame_strike'); if (holds(z.h, 'drilled') !== want) return 'with ' + bar[1] + ' on the bar the next Power Strike is ' + (want ? 'plain' : 'raised');
    }
    return null;
  },
  swords: async (M) => {
    const x = await worn(M, 'barrow_knights_blade', 'shield', 'tank', PACK); x.use('battering_ram');
    if (x.h.shield !== Math.floor((x.h.maxHp * 180) / 1000)) return 'Battering Ram shields for ' + x.h.shield + ' of ' + x.h.maxHp;
    const y = await worn(M, 'charred_sabre', 'shield', 'tank', [...TWO, { x: 16, y: 3 }]); y.use('give_it_back', y.h);
    const on = y.mons.map((m) => +holds(m, 'blunted')).join(''); if (on !== '110' || holds(y.h, 'blunted')) return 'Give It Back blunts ' + on;
    return null;
  },
  idols: async (M) => {
    for (const [arm, role, move] of [['shield', 'tank', 'give_it_back'], ['spirit_blades', 'melee_dps', 'one_for_each']]) {
      const x = await worn(M, 'kobold_idol', arm, role, PACK), mate = x.mate(2, 11); x.use(move, x.h);
      if (!holds(x.h, 'emboldened') || !holds(mate, 'emboldened')) return move + ' emboldens nobody';
      const left = mate.statuses.find((s) => s.s === 'emboldened').left; if (left !== 16000) return move + ' emboldens for ' + left;
    }
    for (const [arm, role, move] of [['restoration', 'healer', 'nothing_wasted'], ['grimoire', 'mage', 'loose_binding'], ['grimoire', 'mage', 'back_from_the_page']]) {
      const x = await worn(M, 'sallows_wreath', arm, role, PACK, 7), mate = x.mate(2, 11); mate.hp = Math.floor(mate.maxHp / 2);
      const was = mate.hp, n = x.sc.events.length; x.use(move);
      const got = x.sc.events.slice(n).filter((e) => e.type === 'heal' && e.t === mate.id && e.ability === 'sallows_wreath');
      if (got.length !== 1 || got[0].amount !== Math.floor((mate.maxHp * 140) / 1000) || mate.hp <= was) return move + ' heals an ally ' + got.map((e) => e.amount).join();
    }
    return null;
  },
  mail: async (M) => {
    for (const [arm, role, move, self] of [['shield', 'tank', 'get_behind_me'], ['restoration', 'healer', 'breaking_wave'], ['restoration', 'healer', 'turned_to_a_toad', true]]) {
      const x = await worn(M, 'grave_guards_mail', arm, role, [...TWO, { x: 14, y: 3 }], 7), hurt = x.mate(2, 11), well = x.mate(3, 10); hurt.hp = Math.floor(hurt.maxHp / 10);
      x.use(move, self ? x.mons[0] : hurt); const g = guard(hurt);
      if (!g || g.left !== 16000 || g.pw !== 3000) return move + ' guards the hurt one ' + JSON.stringify(g);
      if (guard(well) || guard(x.h)) return move + ' guards the others too';
    }
    return null;
  },
  club: async (M) => {
    for (const [move, mons, want] of [['hammerfall', PACK, true], ['hammerfall', TWO, false], ['twice_the_size', TWO, true], ['topple', TWO, true], ['quake_line', PACK, false], ['turning_cut', PACK, true], ['turning_cut', TWO, false]]) {
      const x = await worn(M, 'klappas_club', 'club', 'melee_dps', mons); x.use(move, move === 'twice_the_size' ? x.h : null);
      const many = move === 'turning_cut' ? 1 : 4, id = many > 1 ? 'grand_slam_four' : 'grand_slam';
      if (count(x.h, id) !== (want ? many : 0) || (many > 1 && holds(x.h, 'grand_slam'))) return move + ' on ' + mons.length + (want ? ' readies nothing' : ' readies the double blow');
    }
    const x = await worn(M, 'klappas_club', 'club', 'melee_dps', PACK); x.use('twice_the_size', x.h); x.use('crack_plate');
    return count(x.h, 'grand_slam_four') === 3 ? null : 'one Sunder Armor leaves ' + count(x.h, 'grand_slam_four') + ' of 4';
  },
  ring: async (M) => {
    const kept = async (ice) => {
      const x = await worn(M, 'stokers_ring', 'shield', 'tank', PACK); if (ice) { x.use('frost_slam'); if (!holds(x.h, 'stoked')) return ['the Ice rune spell raised nothing']; }
      x.use('give_it_back', x.h); if (holds(x.h, 'stoked')) return ['it is not spent'];
      x.hit(x.h, 1); const st = x.h.statuses.filter((s) => s.s === 'holding_back'); return st.map((s) => s.scale);
    };
    const plain = await kept(false), more = await kept(true);
    if (!(plain.length === 2) || more.length !== 2) return 'it keeps ' + plain + ' and ' + more;
    return more.every((s, i) => s === Math.floor(plain[i] * 1.45)) ? null : 'raised it keeps ' + more + ', plain ' + plain;
  },
  pennies: async (M) => {
    for (const [arm, move] of [['dual_axe', 'not_yet'], ['scythe', 'harvest_supper']]) for (const [share, want] of [[0.5, true], [0.9, false]]) {
      const x = await worn(M, 'ferry_pennies', arm, 'melee_dps', PACK); x.h.hp = Math.floor(x.h.maxHp * share); x.use(move, x.h);
      if (count(x.mons[0], 'blunted_three') !== (want ? 3 : 0)) return move + ' at ' + share * 100 + '% health: ' + !want;
    }
    const y = await worn(M, 'ferry_pennies', 'dual_axe', 'melee_dps', PACK); y.inst.heroes[y.h.id].slots = [{ kind: 'ability', slot: { action: { type: 'ability', id: 'not_yet' }, conditions: [], join: 'and' } }];
    y.inst.atMs = y.sc.atMs; y.hit(y.h, y.h.hp + 500); y.answer();
    if (!y.h.alive || !holds(y.h, 'not_yet')) return 'the killing blow started nothing';
    if (!holds(y.mons[0], 'blunted_three')) return 'Not Yet started by itself and the Pennies did not hear it';
    M.damage.landHit(y.inst, y.sc, y.mons[0], y.h, 50, null, { id: 'basic' }); (await of(M, 'src/core/hunt/status.js')).spendOnce(y.mons[0], y.sc);
    return count(y.mons[0], 'blunted_three') === 2 ? null : 'its blow leaves ' + count(y.mons[0], 'blunted_three') + ' of 3';
  },
  others: async (M) => {
    const g = await worn(M, 'greened_bracers', 'restoration', 'healer', PACK, 7); g.use('nothing_wasted'); if (count(g.h, 'steeped_four') !== 4) return 'Nothing Wasted readies ' + count(g.h, 'steeped_four') + ' heals';
    const s = await worn(M, 'fleshers_strop', 'grimoire', 'mage', PACK, 7); s.use('crossed_out'); if (!holds(s.mons[0], 'echo')) return 'Crossed Out does not hit again';
    const a = await worn(M, 'gatekeepers_answer', 'javelin', 'skirmisher', PACK); a.use('thrown_back', a.h); const n = a.sc.events.length; a.inst.atMs = a.sc.atMs; M.damage.landHit(a.inst, a.sc, a.mons[0], a.h, 50, null, { id: 'basic', exact: true }); a.answer();
    if (a.sc.events.slice(n).filter((e) => e.type === 'dmg' && e.ability === 'gatekeepers_answer').length !== 1) return 'under Thrown Back nothing answers';
    for (const big of ['straight_through', 'short_fuse', 'all_together']) {
      const p = await worn(M, 'provosts_longbow', 'ranged', 'ranger', PACK, 7); p.cools(big, 30000); p.cools('flame_volley', 9000); p.use('precision_shot');
      if (p.left(big) !== 29000 || p.left('flame_volley') !== 8000) return 'Precision Shot leaves ' + big + ' ' + p.left(big);
    }
    return null;
  },
  once: async (M) => {
    const A = await of(M, AB), S = (await of(M, SG)).SIGNATURES, R = await of(M, SR), big = Object.keys(A.ABILITIES).filter(A.isUltimate);
    if (!A.standsFor('battering_ram', 'power_strike', true)) return 'a rule on Power Strike alone does not hear Battering Ram';
    for (const u of big) for (const name of Object.keys(A.ABILITIES)) if (name !== u && A.isMove(u, name)) return u + ' answers to ' + name + ' for a Talent and a bar rule too';
    for (const id of Object.keys(S)) for (const u of big) {
      const on = R.signatureReacts(id).filter((r) => r.of && A.standsFor(u, r.of, r.itself === true) && !(r.not && r.not.includes(u)));
      if (new Set(on.map((r) => [r.on, r.do, r.move, r.status].join())).size !== on.length) return u + ' starts ' + id + ' twice';
    }
    return null;
  },
};
const mutants = [
  { name: 'an Ultimate starts nothing', case: 'gauntlets', edits: [[AB, 'isMove(id, name) || isMove(over, name)', 'isMove(id, name)']] },
  { name: 'a whole reset reaches Battering Ram', case: 'gauntlets', edits: [[SG, "do: 'reset', move: 'battering_ram', ms: 3000", "do: 'ready', move: 'battering_ram', ms: 3000"]] },
  { name: 'Power Strike leaves Give It Back alone', case: 'gauntlets', edits: [[SG, "move: 'give_it_back', ms: 3000", "move: 'power_strike', ms: 3000"]] },
  { name: 'a raise nothing can spend is laid', case: 'gauntlets', edits: [[RX, 'return !r.castOf || !bar.length ||', 'return true || !bar.length ||']] },
  { name: 'a rule named for one ability alone is deaf to its Ultimate', case: 'once', edits: [[AB, 'return itself ? over === name', 'return itself ? id === name']] },
  { name: 'the Saber blunts its own hero\'s aim', case: 'swords', edits: [[SG, "status: 'blunted', r: 1 }] } }", "status: 'blunted', r: 5 }] } }"]] },
  { name: 'the guard goes to the caster', case: 'mail', edits: [[RX, '(share(b) < share(a) ? b : a)', '(share(b) > share(a) ? b : a)']] },
  { name: 'one cast is raised, not four', case: 'club', edits: [[RX, 'i < (row.times || 1); i++) applyStatus(inst, t', 'i < 1; i++) applyStatus(inst, t']] },
  { name: 'the Idol from an Ultimate is as short', case: 'idols', edits: [[SG, "status: 'emboldened', ms: 16000", "status: 'emboldened', ms: 4000"]] },
  { name: 'the plain rule plays beside its own', case: 'club', edits: [[SG, "Object.fromEntries(['twice_the_size', 'topple']", "Object.fromEntries(['twice_the_size']"]] },
  { name: 'the raise is lost on Give It Back', case: 'ring', edits: [['src/core/hunt/abilities.js', 'statusRow(row.selfStatus).releases) for', 'false) for']] },
  { name: 'Not Yet starts unheard', case: 'pennies', edits: [['src/core/hunt/last-ultimates.js', "queueOn(inst, t, 'cast'", "if (false) queueOn(inst, t, 'cast'"]] },
  { name: 'the Longbow leaves the Ultimate alone', case: 'others', edits: [[RX, 'sc.atMs), row.sig === true)', 'sc.atMs), false)']] },
  { name: 'Thrown Back is no stance', case: 'others', edits: [[SG, "'ground_held', 'thrown_back']", "'ground_held']"]] },
];

await suiteH4('hunt-core/signature-ultimates', cases, mutants);
