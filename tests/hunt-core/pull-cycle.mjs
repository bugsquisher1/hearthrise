// tests/hunt-core/pull-cycle.mjs — src/core/hunt/pull-cycle.js + hunt-spawn.newHuntWorld (spec §3.2 #3, #16-18;
// parity PC-02..16). A solo hunt is a party of one: every case here runs the same code a party does.
// Run by run-all.mjs.
import { suite, H, E, inst2, sc2, run, world, partyWorld, PARTY_GROUND, groundRow } from './fixtures/h2.js';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { member, T0 } from './fixtures/h1.js';

const P = 'src/core/hunt/pull-cycle.js';
const G = 'src/data/hunt-grounds.js';
const firstPull = (M, inst, max) => {
  const sc = sc2(M, 3);
  let at = null;
  run(M, inst, max || 400, sc, () => { if (sc.events.some((e) => e.type === 'pull')) { at = true; return false; } return true; });
  return at ? sc : null;
};
const cheb = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const strong = { maxHp: 2000, acc: 1000, maxHit: 40 };
/* PARTY_GROUND's way to P0 runs past the corridor's rat (P2) and up past the west room's slime (P1), and a pack on the way is pulled
   there (pull-cycle.js packOnTheWay): a case about the route's own pull of P0 stands only P0's pack */
const onlyPack = (inst, p) => {
  const w = inst.world;
  w.units = w.units.filter((u) => u.side !== 'mon' || u.pocket === p);
  w.packs.forEach((pk, q) => { if (q !== p) Object.assign(pk, { alive: false, respawnAtMs: 1e15 }); });
  return inst;
};

/* A ground whose packs stand in the ring round the pull tile (grounds/shape.js box), as a pack does when nothing spreads it */
const RING = [[0, -1], [1, 0], [0, 1], [-1, 0], [1, -1], [1, 1], [-1, 1], [-1, -1]];
const ringed = (g) => ({ ...g, pockets: g.pockets.map((pk) => { const pack = pk.pack.map((s, i) => ({ monster: s.monster, x: pk.pull[0] + RING[i][0], y: pk.pull[1] + RING[i][1] })); return { ...pk, spread: false, pack, spawns: pack.slice(0, pk.spawns.length) }; }) });

const cases = {
  /* PC-03 / PC-04 / PC-06 + spec §3.2 #3: the leader walks to the pack, pulls inside its area, and the whole pocket turns on him. */
  'pull-on-approach': (M) => {
    const inst = onlyPack(partyWorld(M, [{ role: 'ranger' }, { role: 'tank' }]), 0);
    const w = inst.world;
    if (w.leader !== 2) return 'the tank (unit 2) must lead the pull, leader is ' + w.leader;
    if (!firstPull(M, inst)) return 'no pull in 40 s';
    const k = M.movement.unitById(inst, 2);
    if (!M.leash.inArea(inst, 0, k.x, k.y)) return 'the pull started with the leader outside the pack area';
    /* (the living ones: since the party scale a 2-hero pack can lose a monster in the pull's own sub-step) */
    const pack = w.units.filter((u) => u.side === 'mon' && u.pocket === 0 && u.alive);
    if (!pack.length || pack.some((m) => m.target !== 2)) return 'not every monster of the pocket targets the leader';
    return w.phase === 'fight' && w.packs[0].aggro && w.packs[0].holder === 2 ? null : 'the pack is not held by the leader';
  },
  /* PC-05: a kiting leader (a solo ranger: no Melee → chase off) pulls from its distance, never walking into the pack. */
  'kiter-pulls-from-range': (M) => {
    const inst = onlyPack(partyWorld(M, [{ role: 'ranger' }]), 0);
    const k = inst.world.units[0];
    if (!M.roles.kites(k)) return 'fixture: a solo ranger must kite by default';
    if (!firstPull(M, inst)) return 'the kiter never pulled';
    const near = Math.min(...inst.world.units.filter((u) => u.side === 'mon' && u.pocket === 0 && u.alive).map((m) => cheb(m, k)));
    if (near > k.dist + 1) return 'the kiter pulled from ' + near + ' tiles, beyond its distance + 1';
    return near >= 2 ? null : 'the kiter walked into the pack before pulling (' + near + ' tile)';
  },
  /* A PACK ON THE WAY (Tyler 2026-12-06: "On depth 4 of 20 (Sewer) after killing the rat king, the party walked right past the swarm of
     bats"). Bound for the drain rats (P0) from the King's corridor, the Sewer's walk runs through the bats' room (P2): the bats see the
     leader and he pulls them there; cleared, the route is where it was and the next pull is the rats'. */
  'a-pack-on-the-way-is-pulled': (M) => {
    const sewer = M.grounds.HUNT_GROUNDS.millrace_sewer;
    if (!sewer) return 'CONTROL: no Sewer ground';
    const g = { ...sewer, start: [[44, 23]] };
    const { grid } = M.hg.huntGroundOf(sewer.hunt);
    const inst = Object.assign(inst2(M, M.hs.newHuntWorld(g, grid, [Object.assign({ role: 'tank' }, strong)]), g), { grid });
    const w = inst.world;
    if (w.routeIdx !== 0 || g.route[0] !== 0) return 'fixture: the walk must be bound for the drain rats (P0)';
    if (!w.packs[2].alive) return 'fixture: the bats (P2) are not standing';
    const sc = sc2(M, 3);
    const pulls = [];
    run(M, inst, 1200, sc, () => {
      const n = sc.events.filter((e) => e.type === 'pull').length;
      if (n > pulls.length) pulls.push({ pocket: sc.events.filter((e) => e.type === 'pull')[n - 1].pocket, routeIdx: w.routeIdx });
      return pulls.length < 2;
    });
    if (!pulls.length) return 'no pull in 120 s';
    if (pulls[0].pocket !== 2) return 'bound for P0 the party walked through the bats\' room (P2) and pulled P' + pulls[0].pocket + ' first';
    if (pulls.length < 2) return 'the bats were pulled but the party never pulled again (120 s)';
    return pulls[1].pocket === 0 && pulls[1].routeIdx === 0 ? null : 'after the bats the route moved on: next pull P' + pulls[1].pocket + ' at route step ' + pulls[1].routeIdx + ', want P0 at step 0';
  },
  /* ...and only a pack that SEES him, of a pocket still ahead in the lap: bound for the west room (P1) from the east room's door, the east
     pack (P0) is pulled when one of it stands within HUNT_TUNING.passNotice tiles in sight, never from the room's far corner, and never
     when the lap already pulled it (route [0, 1]: P0 stood up again behind the party; pulling it each pass farmed Carter's Rest's troll
     pickers, held depth 100 for 64) */
  'a-pack-sees-only-a-near-leader': (M) => {
    const firstPocket = (mx, my, route = [1, 0], routeIdx = 0) => {
      const ground = groundRow({ start: [[10, 3]], route });
      const k = H(M, 1, 10, 3, 'tank', strong);
      const w = world(M, [k, E(M, 2, 0, mx, my, null), E(M, 3, 1, 4, 3, null)], { phase: 'travel', leader: 1, routeIdx,
        packs: [{ alive: true, aggro: false, holder: null }, { alive: true, aggro: false, holder: null }, { alive: false, aggro: false, holder: null }] });
      const sc = sc2(M, 1);
      run(M, inst2(M, w, ground), 200, sc, () => !sc.events.some((e) => e.type === 'pull'));
      const e = sc.events.find((x) => x.type === 'pull');
      return e ? e.pocket : null;
    };
    const far = firstPocket(18, 6), near = firstPocket(13, 3), behind = firstPocket(13, 3, [0, 1], 1);
    if (far !== 1) return 'a pack in the room\'s far corner, 8 tiles off, was pulled on the way (first pull P' + far + ', want P1)';
    if (behind !== 1) return 'a pack the lap already pulled was pulled again on the way (first pull P' + behind + ', want P1)';
    return near === 0 ? null : 'a pack 3 tiles off in sight was walked past (first pull P' + near + ', want P0)';
  },
  /* PC-07 / PC-08 / PC-10: a strong solo hero clears pocket after pocket, regroups between, and loops the route. */
  'route-loops': (M) => {
    const inst = partyWorld(M, [Object.assign({ role: 'tank' }, strong)]);
    const sc = sc2(M, 5);
    const pulls = [];
    let seen = 0;
    run(M, inst, 9000, sc, () => {
      for (; seen < sc.events.length; seen++) if (sc.events[seen].type === 'pull') pulls.push(sc.events[seen].pocket);
      return inst.world.runs < 1 || pulls.length < 4;
    });
    /* (the corridor's rat on the way to P0, and the slime past the west door, are pulled on the way: packOnTheWay) */
    if (![0, 1, 2].every((p) => pulls.slice(0, 4).includes(p))) return 'pulls went ' + JSON.stringify(pulls) + ', expected every pocket of the route in its first lap';
    if (!sc.events.some((e) => e.type === 'respawn')) return 'pocket 0 came back without a respawn';
    return inst.world.runs >= 1 ? null : 'the run counter did not move';
  },
  /* ONE TANK HOLDS (Tyler 2026-10-22): the leader's pick, read by the settle into world.holdNext, takes force at
     the LAP boundary (the moment world.runs moves), never mid-pull: through the whole first lap the pick in force
     stays the old one, at the lap's end it is the new one. */
  'hold-pick-turns-at-the-lap': (M) => {
    const inst = partyWorld(M, [Object.assign({ role: 'tank' }, strong), Object.assign({ role: 'tank' }, strong)]);
    const w = inst.world;
    const second = w.units.find((u) => u.side === 'hero' && u.id !== w.leader);
    w.hold = null; w.holdNext = second.id;
    const sc = sc2(M, 5);
    let early = null, pocketsSeen = new Set();
    run(M, inst, 9000, sc, () => {
      if (w.runs < 1) { pocketsSeen.add(w.routeIdx); if (w.hold !== null && early === null) early = w.routeIdx; }
      return w.runs < 1;
    });
    if (w.runs < 1) return 'the fixture never finished a lap';
    if (pocketsSeen.size < 2) return 'the fixture lap saw ' + pocketsSeen.size + ' pocket(s)';
    if (early !== null) return 'the pick took force mid-lap (route index ' + early + ')';
    return w.hold === second.id ? null : 'at the lap boundary the pick in force is ' + w.hold + ', not the pending ' + second.id;
  },
  /* A CLEARED ROOM STAYS CLEARED UNTIL THE LAP ENDS (Tyler 2026-12-25, Hask's Ford: "this just gets skipped over"). The way from the Muster
     Line (P4) to the High Barrows (P5) crosses the Company Stores (P3), cleared earlier in the lap: the party walked through a full pack
     nobody fights. Nothing stands there now, the next pull is P5's, and the Stores stand up again as the next lap begins. */
  'a-cleared-room-waits-for-the-lap': (M) => {
    const ford = M.grounds.HUNT_GROUNDS.hasks_ford;
    if (!ford) return 'CONTROL: no Hask\'s Ford';
    const g = { ...ford, start: [[44, 7]] };
    const { grid } = M.hg.huntGroundOf(ford.hunt);
    const inst = Object.assign(inst2(M, M.hs.newHuntWorld(g, grid, [Object.assign({ role: 'tank' }, strong)]), g), { grid });
    const w = inst.world, up = (p) => w.units.filter((u) => u.side === 'mon' && u.alive && u.pocket === p).length;
    const down = (keep, at) => { w.units = w.units.filter((u) => u.side !== 'mon' || u.pocket === keep); w.packs.forEach((pk, q) => { if (q !== keep) Object.assign(pk, { alive: false, aggro: false, respawnAtMs: at }); }); };
    w.routeIdx = 5; down(5, 0);
    const sc = sc2(M, 3);
    let met = 0;
    run(M, inst, 1200, sc, () => { if (w.runs === 0) met = Math.max(met, up(3)); return !sc.events.some((e) => e.type === 'pull'); });
    const first = sc.events.find((e) => e.type === 'pull');
    if (met) return 'the party walked back through the Stores (P3) with ' + met + ' monsters standing that this lap was done with';
    if (!first || first.pocket !== 5) return 'the next pull was P' + (first && first.pocket) + ', want P5';
    run(M, inst, 3000, sc, () => w.runs < 1);
    if (w.runs < 1) return 'the lap never ended';
    run(M, inst, 20, sc);
    if (!up(3)) return 'the next lap began and the Stores never stood up';
    /* ...and packs only the lap holds down are no reason to wait: with P5 fallen a moment ago the route goes on to the lap's end */
    const two = Object.assign(inst2(M, M.hs.newHuntWorld(g, grid, [Object.assign({ role: 'tank' }, strong)]), g), { grid });
    two.world.units = two.world.units.filter((u) => u.side !== 'mon');
    two.world.packs.forEach((pk, q) => Object.assign(pk, { alive: false, respawnAtMs: q === 5 ? 1e15 : 0 }));
    two.world.routeIdx = 5;
    run(M, two, 20, sc2(M, 3), () => two.world.runs < 1);
    return two.world.runs === 1 ? null : 'the party stood waiting at P5 with the rest of its next lap ready';
  },
  /* PC-09: a cleared pack whose timer ran out does not respawn while its pocket is mid-fight; another pocket's does. */
  'pack-not-respawn-mid-fight': (M) => {
    const inst = partyWorld(M, [{ role: 'tank' }]);
    const w = inst.world;
    for (const u of w.units) if (u.side === 'mon' && (u.pocket === 0 || u.pocket === 1)) u.alive = false;
    w.packs[0].alive = false; w.packs[0].respawnAtMs = 0;
    w.packs[1].alive = false; w.packs[1].respawnAtMs = 0;
    w.phase = 'fight'; w.routeIdx = 0;
    const sc = sc2(M, 1, 5000);
    M.hunt['pull-cycle'].respawnPacks(inst, sc);
    if (w.packs[0].alive) return 'the pocket being fought respawned mid-fight';
    if (!w.packs[1].alive || !sc.events.some((e) => e.type === 'respawn' && e.pocket === 1)) return 'an idle pocket whose timer ran out did not respawn';
    w.packs[1].alive = false; w.packs[1].respawnAtMs = 9000;
    M.hunt['pull-cycle'].respawnPacks(inst, sc2(M, 1, 8900));
    return w.packs[1].alive ? 'a pack came back before its respawn time' : null;
  },
  /* NOTHING STRANDS THE PULL CYCLE (lane/a-no-fight-strong-four: the balance matrix's strong four ended "No hits landed", no death, every seed).
     Both cases play the world through world-step's stepSwing, the swing the server's settle runs for every hunt, viewed or not.
     (1) A pack due back while the party walks over its tiles waits for it to walk on. The Muster Barrows on Deadly, a full box of eight: the
     Long Barrows came back round the leader walking home from Hask, ringed him (a wall at his back), and only the route's pocket is ever
     pulled, so he stood until the no-fight end. The route's OWN pocket never waits (no wait may hold the party up): round its leader it
     is pulled where it stands. */
  'pack-waits-for-a-party-passing-through': (M) => {
    const g = M.grounds.HUNT_GROUNDS.muster_barrows;
    const { grid } = M.hg.huntGroundOf(g.hunt);
    const p = 3; const pull = g.pockets[p].pull;
    const play = (routeIdx) => {
      const w = M.hs.newHuntWorld(g, grid, [Object.assign({ role: 'tank' }, strong)], { density: 8 });
      const k = w.units[0];
      w.units = w.units.filter((u) => u.side !== 'mon' || u.pocket !== p);
      Object.assign(w.packs[p], { alive: false, respawnAtMs: 0 });
      /* the leader on the ring's north tile, the route on `routeIdx` */
      Object.assign(k, { x: pull[0], y: pull[1] - 1, fx: pull[0], fy: pull[1] - 1 });
      w.routeIdx = routeIdx;
      const evs = [];
      for (let s = 0; s < 40 && !evs.some((e) => e.type === 'pull'); s++) {
        evs.push(...M.worldstep.stepSwing(w, { ground: g, grid, swingMs: 2000, atMs: s * 2000, rng: M.rng.createRng(M.rng.hashSeed('pass', s)) }).events);
      }
      return evs;
    };
    const through = play(0);
    const first = through.find((e) => e.type === 'pull');
    if (!first) return 'the Long Barrows came back round a leader passing through and he never pulled again in 80 s';
    /* it waits for him to step off its tiles, then stands up (and, seeing him, is pulled on his way: packOnTheWay) */
    const up = through.find((e) => e.type === 'respawn' && e.pocket === p);
    if (!up) return 'the Long Barrows never came back once the leader had walked on';
    if (up.atMs === 0) return 'the Long Barrows came back round the leader standing on its ring (it must wait for him to step off)';
    const own = play(p);
    const back = own.find((e) => e.type === 'respawn' && e.pocket === p);
    if (!back || back.atMs !== 0) return 'the route\'s own pocket waited for its leader to step off (it must come back on time: ' + JSON.stringify(back) + ')';
    const pulled = own.find((e) => e.type === 'pull');
    return pulled && pulled.pocket === p ? null : 'ringed by the route\'s own pocket the leader never pulled it (' + JSON.stringify(pulled) + ')';
  },
  /* (2) A straggler whose target walked out still falls. A member whose hunt ends leaves at its boundary (hunt-spawn.js leaveHero, the settle's
     call) and every monster on it loses its target; a death stops the swing first, so the fight's turn onto the party never ran. Idle, no
     hero could pick it and the pocket never cleared: on Wyvern Roost the Ledge Wyverns shooting the hero who fell stood untouched, and
     the other three stood until the no-fight end. Here a rat on the ranger (a shooter's aim or a peel puts one there) when it walks out. */
  'a-straggler-whose-target-walked-out-still-falls': (M) => {
    const inst = onlyPack(partyWorld(M, [Object.assign({ role: 'tank' }, strong), { role: 'ranger', maxHit: 0 }]), 0);
    const w = inst.world;
    if (!firstPull(M, inst)) return 'no pull in 40 s';
    const r = w.units.find((u) => u.side === 'hero' && u.role === 'ranger');
    const straggler = w.units.find((u) => u.side === 'mon' && u.pocket === 0 && u.alive);
    if (!r || !straggler) return 'fixture: no ranger or no monster standing at the pull';
    straggler.target = r.id;
    M.hs.leaveHero(w, r.id);
    if (straggler.target !== null) return 'fixture: leaveHero no longer drops a target on the hero who left';
    for (let s = 0; s < 30; s++) {
      M.worldstep.stepSwing(w, { ground: inst.ground, grid: inst.grid, swingMs: 2000, atMs: 100000 + s * 2000, rng: M.rng.createRng(M.rng.hashSeed('out', s)) });
      if (!straggler.alive) return null;
    }
    return 'a monster whose target walked out stood idle for 60 s (target ' + straggler.target + ', pack ' + JSON.stringify(w.packs[0]) + ')';
  },
  /* EVERY PACK DOWN, THE LEADER WALKS ON (report #69, v0.2.63: two L45s at Wickstead stood ~7 s on the cleared
     bottom-right pocket, then walked 10 s to a pack already back; a lone knight in the Cellar stood 18 s a lap). With
     every pack down and the route on pocket 1, the leader leaves the pocket it cleared and waits inside pocket 1's area,
     just outside its spawn at its pulling distance (dist + 2), never on the spawn; when pocket 1 is back it pulls it. */
  'all-down-walks-on': (M) => {
    const g = PARTY_GROUND();
    const k = H(M, 1, 14, 4, 'tank');
    const packs = g.pockets.map(() => ({ alive: false, aggro: false, holder: null, respawnAtMs: 1e9 }));
    const inst = inst2(M, world(M, [k], { phase: 'travel', routeIdx: 1, leader: 1, packs, nextId: 2 }), g);
    const spawn = g.pockets[1].spawns[0];
    const sc = sc2(M, 1);
    run(M, inst, 100, sc);
    if (M.leash.inArea(inst, 0, k.x, k.y)) return 'every pack down: the leader still stands on the pocket it cleared at ' + k.x + ',' + k.y;
    if (!M.leash.inArea(inst, 1, k.x, k.y)) return 'every pack down: the leader did not reach the next pocket\'s area in 10 s (at ' + k.x + ',' + k.y + ')';
    const d = cheb(k, spawn);
    if (d > k.dist + 2 || d < 1) return 'the leader waits ' + d + ' tile(s) from the spawn, want 1..' + (k.dist + 2) + ' (outside the spawn, at its pulling distance)';
    const at = { x: k.x, y: k.y };
    run(M, inst, 30, sc);
    if (k.x !== at.x || k.y !== at.y) return 'the waiting leader wandered from ' + at.x + ',' + at.y + ' to ' + k.x + ',' + k.y;
    inst.world.packs[1].respawnAtMs = sc.atMs;
    let pulled = false;
    run(M, inst, 30, sc, () => { pulled = sc.events.some((e) => e.type === 'pull' && e.pocket === 1); return !pulled; });
    return pulled ? null : 'pocket 1 came back and the waiting leader did not pull it within 3 s';
  },
  /* PC-02: a spawn tile someone stands on shifts to the first free tile inside the area; ids stay unique and ascending. */
  'spawn-free-tile': (M) => {
    const g = PARTY_GROUND();
    const blocker = H(M, 1, 14, 3, 'tank');
    const inst = inst2(M, world(M, [blocker], { nextId: 2, packs: g.pockets.map(() => ({})) }), g);
    M.hunt['pull-cycle'].spawnPack(inst, 0, null);
    const mons = inst.world.units.filter((u) => u.side === 'mon');
    if (mons.length !== 2) return 'expected 2 rats, got ' + mons.length;
    if (mons.some((m) => m.x === 14 && m.y === 3)) return 'a rat spawned on the hero';
    if (mons.some((m) => !M.leash.inArea(inst, 0, m.x, m.y) || cheb(m, { x: 14, y: 3 }) > 3 && !(m.x === 15 && m.y === 4))) return 'a rat spawned outside its area or beyond 3 tiles';
    if (mons[0].speed !== M.MONSTERS.rat.speed) return 'the rat does not walk at its row speed';
    return M.worldstate.validate(inst.world).length ? M.worldstate.validate(inst.world).join('; ') : null;
  },
  /* PC-11: regroup waits regroupMs AND until every hero is up and within regroupRadius of the leader. */
  'regroup-waits-for-all': (M) => {
    const T = M.tuning.HUNT_TUNING;
    const mk = (farX, down) => {
      const k = H(M, 1, 2, 8, 'tank'); const f = H(M, 2, farX, 8, 'ranger', down ? { alive: false, hp: 0 } : {});
      return inst2(M, world(M, [k, f], { phase: 'regroup', phaseMs: T.regroupMs, regroupNext: true, leader: 1, packs: PARTY_GROUND().pockets.map(() => ({ alive: true })) }), PARTY_GROUND());
    };
    const steps = (inst, n) => { const sc = sc2(M, 1); for (let i = 0; i < n; i++) { M.hunt['pull-cycle'].runPhase(inst, sc); sc.atMs += 100; } return inst.world.phase; };
    const near = mk(2 + T.regroupRadius);
    if (steps(near, T.regroupMs / 100 - 1) !== 'regroup') return 'regroup ended before regroupMs';
    if (steps(near, 1) !== 'travel' || near.world.routeIdx !== 1) return 'regroup did not move on to the next pocket';
    /* a rest saved longer than any this engine gives (ten minutes at a Cellar door, before 2026-12-27) is over in its own length */
    const door = mk(3); door.world.phaseMs = 600000;
    if (steps(door, T.regroupMs / 100) !== 'travel') return 'a saved rest of ten minutes was waited out';
    if (steps(mk(3 + T.regroupRadius), 100) !== 'regroup') return 'regroup left a hero ' + (T.regroupRadius + 1) + ' tiles behind';
    return steps(mk(4, true), 100) === 'regroup' ? null : 'regroup moved on with a dead hero still in the world (it leaves at its boundary)';
  },
  /* PC-13 / PC-14 / PC-15 (Tyler 2026-10-19): the leader DIES → wipe: packs reset and heal, the living walk to the
     entrance and regroup; the dead leader never stands up (its hunt ends at its boundary, combat-sim.js). */
  'wipe-resets-pack': (M) => {
    const inst = partyWorld(M, [{ role: 'tank' }, { role: 'ranger' }]);
    const w = inst.world;
    const k = w.units[0]; const r = w.units[1];
    const rat = w.units.find((u) => u.side === 'mon' && u.pocket === 0);
    w.phase = 'fight'; w.packs[0].aggro = true; w.packs[0].holder = 1;
    for (const m of w.units) if (m.side === 'mon' && m.pocket === 0) m.target = 1;
    rat.hp = 1;
    const sc = sc2(M, 1);
    M.damage.landHit(inst, sc, rat, k, 100000, null, null);
    if (!sc.events.some((e) => e.type === 'wipe')) return 'no wipe when the leader fell';
    if (w.packs[0].aggro || rat.target !== null || rat.hp !== rat.maxHp) return 'the pack did not reset and heal';
    if (w.phase !== 'regroup' || w.regroupNext) return 'phase is ' + w.phase + ' after a wipe: the party must regroup and retry the same pocket';
    const seat = PARTY_GROUND().start[0];
    if (!r.goal || r.goal[0] !== seat[0] || r.goal[1] !== seat[1]) return 'the living hero is not walking to the entrance';
    const tick = (n) => { for (let i = 0; i < n; i++) { M.hunt['pull-cycle'].runPhase(inst, sc); sc.atMs += 100; } };
    tick(1200);
    return !k.alive && k.hp === 0 ? null : 'the dead leader stood up (' + k.hp + ' HP): a death is never undone in a hunt';
  },
  /* PC-12 / CORE_NUMBERS Q6: out of a fight heroes regain oocRegenPermillePerS of max HP a second, in a fight
     inFightRegenPermillePerS; both times the hero's Inner Flame regen rate (regenPm). */
  'ooc-regen': (M) => {
    const mk = (phase) => {
      const h = H(M, 1, 2, 8, 'tank', { hp: 100, maxHp: 200 });
      const packs = PARTY_GROUND().pockets.map((_, i) => ({ alive: i === 0, aggro: i === 0, holder: i === 0 ? 1 : null, respawnAtMs: 1e9 }));
      return [h, inst2(M, world(M, [h, E(M, 2, 0, 14, 3, 1)], { phase, leader: 1, packs }), PARTY_GROUND())];
    };
    const [h, inst] = mk('regroup');
    const sc = sc2(M, 1);
    for (let i = 0; i < 10; i++) M.hunt['pull-cycle'].runPhase(inst, sc);
    const want = 100 + Math.floor((200 * M.tuning.HUNT_TUNING.oocRegenPermillePerS) / 1000);
    if (h.hp !== want) return 'one second out of combat: ' + h.hp + ' HP, expected ' + want;
    const [f, fi] = mk('fight');
    for (let i = 0; i < 10; i++) M.hunt['pull-cycle'].runPhase(fi, sc2(M, 1));
    const fight = 100 + Math.floor((200 * M.coreModel.VITALS.inFightRegenPermillePerS) / 1000);
    if (f.hp !== fight) return 'one second in a fight: ' + f.hp + ' HP, expected ' + fight;
    const [p, pi] = mk('regroup');
    p.regenPm = 1500;
    for (let i = 0; i < 10; i++) M.hunt['pull-cycle'].runPhase(pi, sc2(M, 1));
    const prayed = 100 + Math.floor((200 * M.tuning.HUNT_TUNING.oocRegenPermillePerS * 1500) / 1000000);
    return p.hp === prayed ? null : 'Inner Flame x1.5: ' + p.hp + ' HP, expected ' + prayed;
  },
  /* THE OWN HEAL (the fist line's wraps, src/data/fists.js; combat-sim.js syncUnit writes `selfHealPm` on the unit): a hurt hero
     regains that permille of max HP a second on top of the regen, in a fight and out of one, never multiplied by Inner Flame
     (the pull-cycle.js tickHeroes formula, per 100 ms sub-step). A hero with none regains exactly what it did. */
  'own-heal': (M) => {
    const mk = (phase, o) => {
      const h = H(M, 1, 2, 8, 'tank', { hp: o.hp || 1000, maxHp: 2000 });
      /* the settle's boundary numbers, written on the unit as syncUnit writes them (makeUnit keeps only the persisted fields) */
      if (o.selfHealPm) h.selfHealPm = o.selfHealPm;
      if (o.regenPm) h.regenPm = o.regenPm;
      const packs = PARTY_GROUND().pockets.map((_, i) => ({ alive: i === 0, aggro: i === 0, holder: i === 0 ? 1 : null, respawnAtMs: 1e9 }));
      return [h, inst2(M, world(M, [h, E(M, 2, 0, 14, 3, 1)], { phase, leader: 1, packs }), PARTY_GROUND())];
    };
    const second = (phase, o) => { const [h, inst] = mk(phase, o); for (let i = 0; i < 10; i++) M.hunt['pull-cycle'].runPhase(inst, sc2(M, 1)); return h.hp; };
    /* per sub-step floor(2000 x (rate x regenPm + selfHealPm x 1000) x 100 / 1e6) milli-HP, ten sub-steps a second */
    const want = (rate, pm, own) => 1000 + Math.floor((10 * Math.floor((2000 * (rate * pm + own * 1000) * 100) / 1000000)) / 1000);
    const fight = M.coreModel.VITALS.inFightRegenPermillePerS, rest = M.tuning.HUNT_TUNING.oocRegenPermillePerS;
    const rows = [['fight, healing 8', 'fight', { selfHealPm: 8 }, want(fight, 1000, 8)], ['fight, none', 'fight', {}, want(fight, 1000, 0)],
      ['resting, healing 8', 'regroup', { selfHealPm: 8 }, want(rest, 1000, 8)], ['fight, healing 8, Inner Flame x1.5', 'fight', { selfHealPm: 8, regenPm: 1500 }, want(fight, 1500, 8)]];
    for (const [label, phase, o, w] of rows) { const got = second(phase, o); if (got !== w) return label + ': one second gave ' + got + ' HP, expected ' + w; }
    return second('fight', { selfHealPm: 8, hp: 2000 }) === 2000 ? null : 'a whole hero went over its max';
  },
  /* PC-16: a corpse lingers corpseMs, then is removed. */
  'corpse-removed': (M) => {
    const m = E(M, 2, 0, 13, 3, null, { alive: false, hp: 0 });
    const inst = inst2(M, world(M, [H(M, 1, 2, 8, 'tank'), m]));
    const sc = sc2(M, 1);
    const n = M.tuning.HUNT_TUNING.corpseMs / 100;
    for (let i = 0; i < n - 1; i++) M.hunt['pull-cycle'].clearCorpses(inst, sc);
    if (!inst.world.units.includes(m)) return 'the corpse went early';
    M.hunt['pull-cycle'].clearCorpses(inst, sc);
    return inst.world.units.includes(m) ? 'the corpse never went' : null;
  },
  /* Designer ruling 2026-10-20: A BOSS NEVER REPEATS INSIDE A PULL. On every real ground at every density up to its
     max, each pocket spawns its bosses as built (the Sewer's Rat King, the Warrens' Chief Coppercap, the den's Old
     Grayjaw: once); the extra slots are the pocket's fill rows. A pocket of bosses only keeps its as-built pack. */
  'boss-once-per-pull': (M) => {
    const GH = M.grounds;
    /* (and a room as it was before it had a full box of its own: its pocket's rows alone, filled round again) */
    const { pack: _pack, pull: _pull, spread: _spread, ...king } = GH.HUNT_GROUNDS.millrace_sewer.pockets[5];
    for (let n = 1; n <= 12; n++) if (GH.pullRows({ pockets: [king] }, 0, n).filter((s) => s.monster === 'rat_king').length > 1) return 'a room of spawns alone brings two Rat Kings at ' + n;
    const lead = { role: 'tank', maxHp: 200, acc: 1000, maxHit: 12, def: 0 };
    const named = { coppercap_warrens: 'chief_coppercap', meadowbrook_thicket: 'grayjaw', millrace_sewer: 'rat_king' };
    for (const g of Object.values(GH.HUNT_GROUNDS)) {
      const { grid } = M.hg.huntGroundOf(g.hunt) || {};
      if (!grid) return g.id + ': no grid';
      const top = Math.max(GH.DENSITY_FULL_BOX, ...(g.densityMax || []));
      for (let n = 1; n <= top; n++) {
        const w = M.hs.newHuntWorld(g, grid, [lead], { density: n });
        for (let p = 0; p < g.pockets.length; p++) {
          const got = w.units.filter((u) => u.side === 'mon' && u.pocket === p).map((u) => u.kind);
          for (const k of new Set(g.pockets[p].spawns.map((s) => s.monster).concat(named[g.id] || []))) {
            const once = M.MONSTERS[k] && (M.MONSTERS[k].boss === true || named[g.id] === k);
            const built = g.pockets[p].spawns.filter((s) => s.monster === k).length;
            const have = got.filter((x) => x === k).length;
            if (once && have > built) return g.id + ' pocket ' + p + ' at density ' + n + ' spawned ' + have + ' ' + k + ' (as built ' + built + ')';
          }
        }
      }
    }
    /* the fill really fills: the Sewer's Rat King room at density 7 is the King and six rats */
    const sewer = GH.HUNT_GROUNDS.millrace_sewer;
    const kp = sewer.pockets.findIndex((pk) => pk.spawns.some((s) => s.monster === 'rat_king'));
    const room = GH.pullRows(sewer, kp, 7).map((s) => s.monster);
    if (room.length !== 7 || room.filter((k) => k === 'rat_king').length !== 1) return 'the Rat King room at 7 is ' + room.join(',');
    const sw = M.hs.newHuntWorld(sewer, M.hg.huntGroundOf(sewer.hunt).grid, [lead], { density: 7 });
    const born = sw.units.filter((u) => u.side === 'mon' && u.pocket === kp).length;
    if (born !== 7) return 'the Rat King room spawned ' + born + ' at density 7, want 7';
    const lone = { pockets: [{ spawns: [{ monster: 'rat_king', x: 1, y: 1 }] }] };
    const solo = GH.pullRows(lone, 0, 5);
    return solo.length === 1 && solo[0].monster === 'rat_king' ? null : 'a boss-only pocket at 5 spawned ' + solo.map((s) => s && s.monster).join(',');
  },
  /* A FULL BOX (Andy 10-20): at 8 the Glade's first box rings its pull tile, so the leader pulls from the ring's edge
     (it stood there for the whole hunt); at 7 the ring has a gap and the leader still walks in to the pull tile. THE WAY IN GOES ROUND
     (Tyler 2026-12-07 "the tank zigzags while moving"): his way to the gap is planned round the monsters standing, so he never walks into
     one on his line, stands out the blocked wait and side-steps round it (19 of 28 pulls on the Thicket before, when its packs stood in rings too, the party copying it). */
  'full-box-pull': (M) => {
    const g = ringed(M.grounds.HUNT_GROUNDS.mosslight_glade);
    const { grid } = M.hg.huntGroundOf(g.hunt);
    const pull = g.pockets[0].pull;
    const at = {}, waited = {};
    for (const n of [7, 8]) {
      const inst = Object.assign(inst2(M, M.hs.newHuntWorld(g, grid, [Object.assign({ role: 'tank' }, strong, { def: 0 })], { density: n }), g), { grid });
      const k = inst.world.units[0];
      const sc = sc2(M, 3);
      let most = 0;
      run(M, inst, 600, sc, () => { most = Math.max(most, k.waitMs); return !sc.events.some((e) => e.type === 'pull'); });
      if (!sc.events.some((e) => e.type === 'pull')) return 'density ' + n + ': no pull in 60 s';
      at[n] = cheb(k, { x: pull[0], y: pull[1] });
      waited[n] = most;
    }
    if (at[8] !== 2) return 'at 8 the leader pulled ' + at[8] + ' tile(s) from the pull tile, want 2 (the ring\'s edge)';
    /* (at 8 he walks the plain way to the closed ring and the walled pull takes him at its first blocked step) */
    if (waited[8] > 200) return 'at 8 the leader stood ' + waited[8] + ' ms blocked at the ring before he pulled, want the walled pull at once';
    if (at[7] !== 0) return 'at 7 (a gap in the ring) the leader pulled ' + at[7] + ' tile(s) from the pull tile, want 0 (walked in)';
    return waited[7] === 0 ? null : 'at 7 the leader walked into a monster on his way in and stood ' + waited[7] + ' ms blocked (the zigzag\'s side-step), want never';
  },
  /* A PACK SPREAD ROUND ITS ROOM (Tyler 2026-12-26: "not so uniformly structured"; grounds/shape.js spreadOut): the leader is seen packNotice tiles off the first
     of it, and all eight run at him, the hero the party follows, with no tank and with one ("the initial target is the 'first one in line'"). None turns off
     him before it can hit him, and a tank's Challenge has every one of them ("challenge should ideally pull them all to the tank"). Watched or with the
     page closed it is one hunt (party-world-survives-every-cut). */
  'den-pull': async (M) => {
    const g = M.grounds.HUNT_GROUNDS.meadowbrook_thicket, T = await import(pathToFileURL(join(M.root, 'src/data/hunt-tuning.js')).href);
    const { grid } = M.hg.huntGroundOf(g.hunt);
    if (!g.pockets.every((p) => p.spread)) return 'the Thicket\'s packs are not spread';
    const play = (party, first) => {
      const inst = Object.assign(inst2(M, M.hs.newHuntWorld(g, grid, party.map((h) => Object.assign({}, h, strong, { def: 0 })), { density: 8 }), g), { grid });
      const sc = sc2(M, 3);
      let at = null;
      run(M, inst, 600, sc, () => { if (sc.events.some((e) => e.type === 'pull')) { at = inst.world; return false; } return true; });
      if (!at) return first + ': no pull in 60 s';
      const k = at.units.find((u) => u.id === at.leader), pack = at.units.filter((u) => u.side === 'mon' && u.pocket === at.packs.findIndex((p) => p.aggro) && u.alive);
      if (k.role !== first) return 'the ' + k.role + ' leads, want the ' + first;
      if (pack.length < 7) return first + ': ' + pack.length + ' of the pack stand at the pull';
      if (pack.some((m) => m.target !== k.id)) return first + ': ' + pack.filter((m) => m.target !== k.id).length + ' of the pack run at someone other than the hero in front';
      const near = Math.min(...pack.map((m) => cheb(m, k))), [px, py] = g.pockets[at.packs.findIndex((p) => p.aggro)].pull;
      if (cheb(k, { x: px, y: py }) <= 2) return first + ': walked in among them to the pull tile before one of them stirred';
      return near > T.HUNT_TUNING.packNotice || near < T.HUNT_TUNING.packNotice - 1 ? first + ': pulled ' + near + ' tiles off the nearest, want ' + T.HUNT_TUNING.packNotice : null;
    };
    return play([{ role: 'mage' }, { role: 'tank' }, { role: 'healer' }], 'tank') || play([{ role: 'melee_dps' }, { role: 'mage' }], 'melee_dps');
  },
  /* HE WALKS ON IN (roles.js walksOn): fought where the pack first saw him, at the door, his archer and mage stood out in the tunnel and the pack turned on whoever
     was inside. He goes on to the open ground while they run in, and stands fast once one of them blocks the way or falls. */
  'den-walk-in': async (M) => {
    const g = M.grounds.HUNT_GROUNDS.the_tanyards, { grid } = M.hg.huntGroundOf(g.hunt), far = [];
    for (let seed = 1; seed <= 6; seed++) {
      const inst = Object.assign(inst2(M, M.hs.newHuntWorld(g, grid, [{ role: 'tank' }, { role: 'mage' }].map((h) => Object.assign({}, h, strong, { def: 0 })), { density: 8 }), g), { grid });
      const sc = sc2(M, seed); let from = null, n = 0;
      run(M, inst, 700, sc, () => {
        const w = inst.world, i = w.packs.findIndex((p) => p.aggro), k = w.units.find((u) => u.id === w.leader);
        if (i < 0) return true;
        const d = cheb(k, { x: g.pockets[i].pull[0], y: g.pockets[i].pull[1] });
        if (from === null) from = d;
        if (++n < 20) return true;
        far.push([from, d]); return false;
      });
    }
    const on = far.filter(([a, b]) => b <= a - 2).length;
    return far.length === 6 && on === 6 ? null : 'of ' + far.length + ' pulls at the door he walked on two tiles into the room in ' + on + ' (tiles from its open ground at the pull, then 2 s on: ' + far.join(' / ') + ')';
  },
  /* A GROUND REBUILT UNDER A RUNNING HUNT (combat-sim.js): a hunt saved on another number of packs (more, as when the five-room Mill Cellar's engine is put
     back, or fewer) starts over on the ground's own and is paid on; it used to throw at the walk to a pack that is gone, so the hunt could never be settled. */
  'rebuilt-ground-starts-over': async (M) => {
    const { ground, grid } = (await import(pathToFileURL(join(M.root, 'src/core/hunt-ground.js')).href)).huntGroundOf('mill_cellar'), n = ground.pockets.length;
    for (const saved of [n + 3, 1]) {
      const m = member(M, 'a', { unitId: 1, hp: 200, maxHp: 200 });
      const world = M.spawn.newHuntWorld(ground, grid, [Object.assign({ role: m.hero.role, maxHp: 200, maxMana: 60 }, m.snapshot())]);
      world.packs = Array.from({ length: saved }, (_, i) => ({ ...world.packs[i % n] })); world.routeIdx = saved - 1; world.units = world.units.filter((u) => u.side === 'hero');
      let r = null;
      try { r = M.cs.simulateHuntInstance({ world, nextSwingAtMs: T0, members: [m] }, { tickMs: 2000, seed: (d, i) => M.rng.hashSeed('rebuilt', d, i), monsters: M.MONSTERS, ground, grid, toMs: T0 + 120000 }); } catch (e) { return 'a hunt saved on ' + saved + ' packs stopped for good: ' + e.message; }
      if (r.world.packs.length !== n) return 'a hunt saved on ' + saved + ' packs stands on ' + r.world.packs.length + ' of the ground\'s ' + n;
      if (!(m.state.stats.kills > 0)) return 'two minutes on, the hunt saved on ' + saved + ' packs killed nothing';
    }
    return null;
  },
  /* THE WAY ROUND IS NEVER A WALK ROUND THE MAP (movement.js wayRound): two rats of the pack stand in the door between the rooms, the
     only other way the corridor loop, 14 steps longer. The leader walks the plain way to the door and pulls there (walled); he never
     takes the corridor round (the Flooded Wing's vault closing its corridor sent him round the whole map: 8% of its pay). */
  'way-round-bounded': (M) => {
    const ground = groundRow({ start: [[5, 3]], route: [0], pockets: [{ room: [7, 1, 18, 6], spawns: [{ monster: 'rat', x: 9, y: 3 }, { monster: 'rat', x: 9, y: 4 }, { monster: 'rat', x: 15, y: 3 }] }] });
    const inst = partyWorld(M, [Object.assign({ role: 'tank' }, strong)], ground);
    const k = inst.world.units[0];
    const sc = sc2(M, 3);
    let corridor = false;
    run(M, inst, 400, sc, () => { if (k.y >= 7) corridor = true; return !sc.events.some((e) => e.type === 'pull'); });
    if (!sc.events.some((e) => e.type === 'pull')) return 'no pull in 40 s';
    if (corridor) return 'the leader walked round the corridor loop to reach the pack, a 14-step detour';
    return k.x <= 8 ? null : 'the leader pulled from ' + k.x + ',' + k.y + ', not at the door';
  },
  /* ...BUT A RANGED LEADER KEEPS THE PLAIN WAY: a kiter pulls from its distance, short of the pack, and planned round, a lone bow came at
     the Glade's packs from another side and dipped under 25% HP three times in six hours at its floor (0 on the plain way, the balance
     simulator); a frontless four's leader walking in, planned round, out-earned the fronted four at Wyvern Roost (lineup-v4 V4-3). A lone
     ranger walking east to the rats, kiting or not, is aimed straight through the first one. */
  'kiter-plain-way': (M) => {
    const ground = groundRow({ start: [[2, 3]], route: [0], pockets: [{ room: [10, 1, 18, 6], spawns: [{ monster: 'rat', x: 14, y: 3 }, { monster: 'rat', x: 17, y: 3 }] }] });
    /* the lone ranger kites; then the same ranger with chase on (a ranged leader walking in, as a frontless four's does) */
    for (const chase of [false, true]) {
      const inst = partyWorld(M, [{ role: 'ranger' }], ground);
      const k = inst.world.units[0];
      if (chase) k.chase = true;
      if (M.roles.kites(k) === chase) return 'fixture: the ranger must ' + (chase ? 'not ' : '') + 'kite';
      M.hunt['pull-cycle'].runPhase(inst, sc2(M, 1));
      if (!k.goal || !k.path.length) return 'the ranger (chase ' + chase + ') set no way to the pack';
      if (!k.path.some(([x, y]) => x === 14 && y === 3)) return 'the ranger\'s way (chase ' + chase + ') to the rats goes round the first one: ' + JSON.stringify(k.path);
    }
    return null;
  },
  /* A FULL BOX THAT CLOSES A CORRIDOR (lane/monster-roles-ford-wings, 2026-11-23): the Catacombs' Flooded Vault rings its pull tile
     in a three-wide corridor at the plank bridge's mouth, so its far edge is a walk round the whole map. The leader coming over the
     bridge pulls from the ring's near edge inside the pack area; he never walks out of it for a roomier edge (he did, the party
     followed him back and forth, and every Steady hunt there ended no_fight) */
  'corridor-box-pull': (M) => {
    const wing = M.grounds.HUNT_GROUNDS.catacomb_flooded_wing;
    if (!wing) return 'CONTROL: no Flooded Wing ground';
    /* its vault alone, the party set down on the bridge (tests/hunt-core/forest-cave.mjs one-choke: the bridge is x 28, y 27 to 32) */
    const vault = wing.pockets.findIndex((pk) => pk.pull && pk.pull[0] === 28 && pk.pull[1] === 19);
    if (vault < 0) return 'CONTROL: the Flooded Wing has no vault pocket pulled at (28, 19)';
    const g = { ...ringed(wing), route: [vault], start: [[28, 30]] };
    const { grid } = M.hg.huntGroundOf(wing.hunt);
    const inst = Object.assign(inst2(M, M.hs.newHuntWorld(g, grid, [Object.assign({ role: 'tank' }, strong, { def: 0 })], { density: 8 }), g), { grid });
    const k = inst.world.units[0], room = g.pockets[vault].room;
    /* (and once at the ring's edge he never walks off from it before the pull: a walk off for the far edge is a walk the party copies,
       whether or not his next re-aim brings him back in time to pull) */
    const sc = sc2(M, 3);
    const pt = { x: 28, y: 19 };
    let edge = false, off = null;
    run(M, inst, 1200, sc, () => {
      const d = cheb(k, pt);
      if (d <= 2) edge = true; else if (edge && d > 3 && !off) off = [k.x, k.y];
      return !sc.events.some((e) => e.type === 'pull');
    });
    if (!sc.events.some((e) => e.type === 'pull')) return 'a full box in the vault\'s corridor drew no pull in 120 s (the leader walked off for another edge)';
    if (off) return 'at the ring\'s edge the leader walked off to ' + off.join(',') + ' before he pulled (a roomier edge round the map)';
    if (!(k.x >= room[0] && k.x <= room[2] && k.y >= room[1] && k.y <= room[3])) return 'the leader pulled the vault from ' + k.x + ',' + k.y + ', outside its pack area';
    const far = cheb(k, { x: 28, y: 19 });
    return far <= 2 ? null : 'the leader pulled the vault ' + far + ' tiles from its pull tile, want the ring\'s edge (2)';
  },
  /* engine contract #4/#5 for this lane's fields: a 4-hero party world, cut and JSON-decoded at EVERY swing,
     replays the uncut world event for event and byte for byte, and stays inside the world bound. */
  'party-world-survives-every-cut': (M) => {
    const party = ['tank', 'melee_dps', 'ranger', 'healer'].map((role) => ({ role, maxHit: 2, acc: 600 }));
    /* and a pack spread round its room (den-pull): watched or with the page closed, the Thicket's is one hunt */
    const T = M.grounds.HUNT_GROUNDS.meadowbrook_thicket, spread = M.hg.huntGroundOf(T.hunt).grid;
    const play = (g, cut) => {
      let w = g === T ? M.hs.newHuntWorld(g, spread, party.map((h) => Object.assign({}, h, strong)), { density: 8 }) : partyWorld(M, party, g).world;
      const evs = [];
      for (let s = 0; s < 60; s++) {
        if (cut) w = M.worldstate.decode(JSON.parse(JSON.stringify(M.worldstate.encode(w))));
        const r = M.worldstep.stepSwing(w, { ground: g, grid: g === T ? spread : inst2(M, w, g).grid, swingMs: 2000, atMs: s * 2000, fight: false,
          rng: M.rng.createRng(M.rng.hashSeed('cut', s)) });
        evs.push(...r.events);
        const bad = M.worldstate.validate(w);
        if (bad.length) return { bad };
      }
      return { out: JSON.stringify({ w: M.worldstate.encode(w), evs }) };
    };
    for (const g of [PARTY_GROUND(), T]) {
      const a = play(g, false), b = play(g, true);
      if (a.bad || b.bad) return 'the world failed validation: ' + (a.bad || b.bad).join('; ');
      if (!/"pull"/.test(a.out) || !/"dmg"/.test(a.out)) return 'the party never fought: the test would prove nothing';
      if (a.out !== b.out) return 'a world cut at every swing differs from the uncut world';
    }
    return null;
  },
};

const mutants = [
  { name: 'the party walks past a pack on the way (Tyler 12-06, the Sewer\'s bats)', case: 'a-pack-on-the-way-is-pulled',
    edits: [[P, '  if (passed >= 0) { startPull(inst, sc, k, passed); return; }\n', '']] },
  { name: 'a pack the lap already pulled is pulled again on the way (Carter\'s Rest\'s farm)', case: 'a-pack-sees-only-a-near-leader',
    edits: [[P, '  for (let i = (w.routeIdx % route.length) + 1; i < route.length; i++) {', '  for (let i = 0; i < route.length; i++) {']] },
  { name: 'a pack on the way is noticed from anywhere in its room', case: 'a-pack-sees-only-a-near-leader',
    edits: [[P, '    if (packMonsters(inst, q).some((m) => cheb(m, k) <= HUNT_TUNING.passNotice && los(inst.grid, k, m))) return q;', '    return q;']] },
  { name: 'a pack on the way is noticed through a wall', case: 'a-pack-sees-only-a-near-leader',
    edits: [[P, ' <= HUNT_TUNING.passNotice && los(inst.grid, k, m))) return q;', ' <= HUNT_TUNING.passNotice + 4)) return q;']] },
  { name: 'a pack cleared on the way moves the route on', case: 'a-pack-on-the-way-is-pulled',
    edits: [[P, 'w.regroupNext = p === pocketNow(inst);', 'w.regroupNext = true;']] },
  { name: 'density cycles the as-built spawns, bosses and all (the old engine)', case: 'boss-once-per-pull',
    edits: [[G, '  const rows = pk.pack || pk.spawns;', '  const rows = pk.spawns;'], [G, '.filter((s) => !isBoss(s));\n  const fill', ';\n  const fill']] },
  { name: 'the fill keeps the boss rows', case: 'boss-once-per-pull', edits: [[G, '.filter((s) => !isBoss(s));\n  const fill', ';\n  const fill']] },
  { name: 'the engine ignores the designer\'s pack (Old Grayjaw repeats)', case: 'boss-once-per-pull',
    edits: [[G, '  const rows = pk.pack || pk.spawns;', '  const rows = pk.spawns;'], [G, '(pk.pack ? pk.pack.slice(pk.spawns.length) : rows)', 'rows']] },
  { name: 'a boss-only pocket is filled anyway', case: 'boss-once-per-pull', edits: [[G, ' || !rows.some((s) => !isBoss(s))) return', ') return']] },
  { name: 'spawnPack ignores the density', case: 'boss-once-per-pull', edits: [[P, 'pullRows(inst.ground, p, w.density)', 'pullRows(inst.ground, p, 0)']] },
  /* (was "only one monster aggros": since a pack in the fight turns every idle monster of it onto the party in the same sub-step,
     targeting.js chooseTargets (lane/a-no-fight-strong-four), the rest of the pack aggro anyway and that mutant changed nothing seen) */
  { name: 'the pull turns the pack on a hero who did not pull it', case: 'pull-on-approach',
    edits: [[P, '  for (const m of packMonsters(inst, p)) m.target = monsterRole(inst, m) ? k.id : aimOf(inst, m, k.id);', '  for (const m of packMonsters(inst, p)) m.target = (heroes(inst).find((h) => h.alive && h.id !== k.id) || k).id;']] },
  { name: 'the leader is the first hero by id', case: 'pull-on-approach', edits: [['src/core/hunt-spawn.js', 'leader: pickLeader(units),', 'leader: 1,']] },
  { name: 'a spread pack is walked right into', case: 'den-pull', edits: [[P, '  if (here && pk.spread && !kites(k) && (!b || k.y > b.y)) {', '  if (false) {']] },
  { name: 'he fights a spread pack at the door', case: 'den-walk-in', edits: [['src/core/hunt/roles.js', '    if (walksOn(inst, h)) continue;\n', '']] },
  { name: 'he stops where they saw him', case: 'den-walk-in', edits: [[P, 'if (!walksOn(inst, k)) clearGoal(k);', 'clearGoal(k);']] },
  { name: 'a spread pack picks its own heroes at the pull', case: 'den-pull', edits: [[P, 'm.target = monsterRole(inst, m) ? k.id : aimOf(inst, m, k.id);', 'm.target = (heroes(inst).find((h) => h.alive && h.id !== k.id) || k).id;']] },
  { name: 'a full box walls the leader off (no pull from the edge)', case: 'full-box-pull', edits: [[P, ' || arrived || walled)) {', ' || arrived)) {']] },
  { name: 'a walled leader walks out of the pack area for a roomier edge', case: 'corridor-box-pull',
    edits: [[P, '(x, y) => tiles.has(tileKey(inst.grid, x, y)), (x, y) => !inArea(inst, p, x, y));', '(x, y) => tiles.has(tileKey(inst.grid, x, y)));']] },
  { name: 'a kiting leader walks into the pack', case: 'kiter-pulls-from-range',
    edits: [[P, '  if (here && kites(k)) {', '  if (false) {']] },
  { name: 'the way in is planned through the pack (Tyler 12-07: the tank zigzags)', case: 'full-box-pull',
    edits: [[P, '  if (rounds) wayRound(inst, k, g[0], g[1], 2 * HUNT_TUNING.blockedAvoidRadius);', '  if (rounds) setGoal(inst, k, g[0], g[1]);']] },
  { name: 'a kiter walks the way round too', case: 'kiter-plain-way',
    edits: [[P, '  const rounds = !kites(k) && !!roleOf(k) && roleOf(k).melee;', '  const rounds = true;']] },
  { name: 'a ranged leader that does not kite walks the way round too', case: 'kiter-plain-way',
    edits: [[P, '  const rounds = !kites(k) && !!roleOf(k) && roleOf(k).melee;', '  const rounds = !kites(k);']] },
  { name: 'the way in goes round the whole map (no bound on the detour)', case: 'way-round-bounded',
    edits: [[P, '  if (rounds) wayRound(inst, k, g[0], g[1], 2 * HUNT_TUNING.blockedAvoidRadius);', '  if (rounds) wayRound(inst, k, g[0], g[1], 1e9);']] },
  { name: 'the route never loops', case: 'route-loops', edits: [[P, '{ w.routeIdx = 0; if (last < 0) w.runs += 1; w.hold = w.holdNext; w.leader = pullLeader(inst); }', '{ w.routeIdx = inst.ground.route.length - 1; }']] },
  { name: 'the hold pick never takes force (Tyler 2026-10-22)', case: 'hold-pick-turns-at-the-lap', edits: [[P, ' w.runs += 1; w.hold = w.holdNext; w.leader', ' w.runs += 1; w.leader']] },
  { name: 'the hold pick takes force mid-pull', case: 'hold-pick-turns-at-the-lap', edits: [[P, '  w.routeIdx += 1;\n', '  w.routeIdx += 1; w.hold = w.holdNext;\n']] },
  { name: 'every pack down, the leader stands on the pocket it cleared (report #69)', case: 'all-down-walks-on',
    edits: [[P, '    else awaitPack(inst, k, p);\n', '']] },
  { name: 'the waiting leader walks onto the spawn', case: 'all-down-walks-on',
    edits: [[P, '  if (cheb(k, at) <= reach && inArea(inst, p, k.x, k.y)) { if (k.goal) clearGoal(k); return; }\n', '']] },
  { name: 'a cleared pack stands up behind the party (Tyler 12-25, Hask\'s Ford)', case: 'a-cleared-room-waits-for-the-lap',
    edits: [[P, ' || doneThisLap(inst, p)) continue;', ') continue;']] },
  { name: 'the party waits on a lap that is over', case: 'a-cleared-room-waits-for-the-lap',
    edits: [[P, 'pk.alive || (sc.atMs >= pk.respawnAtMs && doneThisLap(inst, i))', 'pk.alive']] },
  { name: 'a pack respawns mid-fight', case: 'pack-not-respawn-mid-fight', edits: [[P, '    if (w.phase === PHASE.FIGHT && fightPocket(inst) === p) continue;\n', '']] },
  { name: 'a pack comes back round a party passing through (the Muster Barrows four)', case: 'pack-waits-for-a-party-passing-through',
    edits: [[P, '    if (pocketNow(inst) !== p && heroAtPack(inst, p)) continue;\n', '']] },
  { name: 'the route\'s own pocket waits for its leader too', case: 'pack-waits-for-a-party-passing-through',
    edits: [[P, '    if (pocketNow(inst) !== p && heroAtPack(inst, p)) continue;\n', '    if (heroAtPack(inst, p)) continue;\n']] },
  { name: 'a monster whose target walked out stays idle (Wyvern Roost)', case: 'a-straggler-whose-target-walked-out-still-falls',
    edits: [['src/core/hunt/targeting.js', "    if (Number.isInteger(m.target) || !(inst.world.packs[m.pocket] && inst.world.packs[m.pocket].aggro)) continue;\n", '    continue;\n']] },
  { name: 'a spawn ignores who stands there', case: 'spawn-free-tile',
    edits: [[P, '  const taken = (x, y) => inst.occ.mon.has(tileKey(inst.grid, x, y)) || inst.occ.hero.has(tileKey(inst.grid, x, y)) || !inArea(inst, p, x, y);', '  const taken = (x, y) => !inArea(inst, p, x, y);']] },
  { name: 'a saved door wait is waited out', case: 'regroup-waits-for-all',
    edits: [[P, 'Math.min(w.phaseMs, restMs(inst)) - sc.dtMs', 'w.phaseMs - sc.dtMs']] },
  { name: 'regroup ignores the stragglers', case: 'regroup-waits-for-all',
    edits: [[P, '    const together = heroes(inst).every((h) => h.alive && cheb(h, k) <= HUNT_TUNING.regroupRadius);', '    const together = true;']] },
  { name: 'a wipe leaves the pack aggro', case: 'wipe-resets-pack',
    edits: [[P, '  for (let p = 0; p < inst.world.packs.length; p++) if (inst.world.packs[p].aggro) resetPack(inst, p, sc);\n', '']] },
  { name: 'a dead leader stands up', case: 'wipe-resets-pack', edits: [[P, '    if (!h.alive) continue;', '    if (!h.alive) { h.alive = true; h.hp = h.maxHp; continue; }']] },
  { name: 'the resting rate in a fight', case: 'ooc-regen', edits: [[P, "inst.world.phase !== PHASE.FIGHT ? HUNT_TUNING.oocRegenPermillePerS : VITALS.inFightRegenPermillePerS", 'HUNT_TUNING.oocRegenPermillePerS']] },
  { name: 'Inner Flame does not reach HP regen', case: 'ooc-regen', edits: [[P, '    const pm = Number.isInteger(h.regenPm) && h.regenPm > 0 ? h.regenPm : 1000;', '    const pm = 1000;']] },
  { name: 'the own heal never reaches HP', case: 'own-heal', edits: [[P, '? h.selfHealPm * 1000 : 0;', '? 0 : 0;']] },
  { name: 'Inner Flame multiplies the own heal', case: 'own-heal', edits: [[P, '(h.maxHp * (rate * pm + own) * sc.dtMs)', '(h.maxHp * (rate + own / 1000) * pm * sc.dtMs)']] },
  { name: 'the own heal works only in a fight', case: 'own-heal', edits: [[P, '? h.selfHealPm * 1000 : 0;', "&& inst.world.phase === PHASE.FIGHT ? h.selfHealPm * 1000 : 0;"]] },
  { name: 'corpses stay forever', case: 'corpse-removed', edits: [[P, '    if (u.deadMs >= HUNT_TUNING.corpseMs) gone = true;', '']] },
  { name: 'a hunt saved on a ground since rebuilt keeps its old packs', case: 'rebuilt-ground-starts-over',
    edits: [['src/core/combat-sim.js', 'inst.world.packs.length !== ctx.ground.pockets.length', 'false']] },
  { name: 'a swing clock is not persisted', case: 'party-world-survives-every-cut',
    edits: [['src/core/hunt/damage.js', ", ['swingLeftMs', 'int']]),", ']),']] },
  { name: 'the regroup clock is not persisted', case: 'party-world-survives-every-cut',
    edits: [[P, " ['phaseMs', 'int'],", '']] },
];

await suite('hunt-core/pull-cycle', cases, mutants);
