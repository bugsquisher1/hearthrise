// tests/hunt-core/arena.mjs — THE ARENA'S FIGHT (src/core/arena/fight.js on the one engine; Tyler 2026-12-26). Run by run-all.mjs.
//
//   AF-SAME       the same parties and seed are the same fight to the last event, and the page's kept film is that fight; another seed is not
//   AF-EVEN       two identical parties each win about half: neither the seat in the list nor the side of the sand decides it (it was 77 to 97% before
//                 arena-step.js drew who acts first and grid.js mirrored a tie)
//   AF-ENDS       every fight ends inside its mode's time; places are whole, the winner holds the first alone, and the tally says what the events say
//   AF-FOUR       four parties: all four end with a place, and which door a party comes in by does not decide it
//   AF-BACK       a deathmatch: the fallen come back whole after rules.backMs and never sooner, nobody has two lives at once, the score is the other
//                 side's deaths, the first to rules.toKills ends it, and the film has every life and the same score
//   AF-FLAG       Capture the Flag: a flag is dropped where its carrier falls and goes home when touched by its own or left lying, a capture needs the carrier's own
//                 flag at its stand, a carrier runs slower, the third capture ends it, four guards never leave for the other flag, and the film shows each where it is
//   AF-LEAD       a leader on Follow the Leader goes for the lowest HP, so a party on it does what one on Lowest HP does; three alike deal less, and each mode has its own row
//   AF-RUNNER     every party has a hero that takes the flag, whatever it carries or is told, and all-ranged parties meet, hit and score (2026-12-27)
//   AF-SLOW       a slow takes from what a hero hits for (amount.js), so a hero slowed as it swings swings again on time: never both (2026-12-31)
//   AF-FADE       healing fades: nothing before ARENA_FIGHT.fadeFromMs, never past fadeMostPm
//   AF-FREE       a fight reads no hero: a pick naming a Level, gear or gold is the same fight without them
//   AF-TREES      a pick's Talent Tree is played: each of the trees brings its own Ultimate Ability, every one of them is used in a fight and none before
//                 ARENA_FIGHT.ultimateMs; a tree of another weapon is the weapon's first; nothing holds a hero longer than heldMs (none was ever used: 2026-12-31)
//   AF-PARTY      readParty takes four different heroes with a known weapon, tree and target, and nothing else a request carries
//
// The mutants break each rule where it is written and the case must say so.
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { plant, makeReport, ROOT } from './fixtures/h1.js';
import { sourceQuery } from '../../tools/lib/version-stamp.mjs';
import { caughtBy, missWhy } from '../_mutant-verdict.mjs';
import { casesDone } from '../_mutant-batch.mjs';

async function load(root) {
  const imp = (p) => import(pathToFileURL(join(root, p)).href + sourceQuery(root));
  return { D: await imp('src/data/arena.js'), F: await imp('src/core/arena/fight.js'), P: await imp('src/core/arena/party.js'), S: await imp('src/core/hunt/arena-step.js'), A: await imp('src/data/abilities.js'), T: await imp('src/data/roads.js'), film: () => imp('src/hunt-view/arena-film.js') };
}

const four = (weapons, target = 'leader', after = 'nearest') => ({ after, heroes: weapons.map((weapon) => ({ weapon, target })) });
const EVEN = four(['shield', 'spirit_blades', 'ranged', 'restoration']);
/* four hand to hand, each on its nearest, where acting first tells the most (5% of 60 with the planted fault, 45% without) */
const BRAWL = four(['spirit_blades', 'club', 'dual_axe', 'scythe'], 'nearest');
const RED = four(['shield', 'destruction', 'dual_axe', 'restoration'], 'healer');
const said = (f) => JSON.stringify([f.winner, f.places, f.ms, f.why, f.heroes, f.events]);

/* a fixed set of seeds, so a run is the same run every time */
const N = 60;
const cases = {
  'AF-SAME'({ F }) {
    const a = F.arenaFight({ mode: 'duel', parties: [EVEN, RED], seed: 'same' }), b = F.arenaFight({ mode: 'duel', parties: [EVEN, RED], seed: 'same', keep: true });
    if (said(a) !== said(b)) return 'one seed played two fights';
    if (!b.track.length || a.track) return 'the film is not kept when asked, or kept when not';
    return said(a) === said(F.arenaFight({ mode: 'duel', parties: [EVEN, RED], seed: 'other' })) ? 'two seeds played one fight' : null;
  },
  'AF-EVEN'({ F }) {
    let won = 0, drawn = 0;
    for (let i = 0; i < N; i++) { const f = F.arenaFight({ mode: 'duel', parties: [BRAWL, BRAWL], seed: 'even' + i }); if (f.winner === 0) won++; else if (f.winner === null) drawn++; }
    const pct = Math.round((100 * (won + drawn / 2)) / N);
    return pct < 30 || pct > 70 ? 'the first of two identical parties won ' + pct + '% of ' + N : null;
  },
  'AF-LEAD'({ F, D }) {
    const lead = (target) => ({ heroes: ['shield', 'spirit_blades', 'ranged', 'restoration'].map((weapon, i) => ({ weapon, target: i ? 'leader' : target })) });
    const [follow, weakest, nearest] = ['leader', 'weakest', 'nearest'].map((t) => said(F.arenaFight({ mode: 'duel', parties: [lead(t), EVEN], seed: 'lead' })));
    if (follow === nearest || follow !== weakest) return 'a leader on Follow the Leader does not go for the lowest HP';
    const bows = (n) => D.arenaDealt('deathmatch', four([...Array(n).fill('ranged'), ...['shield', 'spirit_blades', 'club'].slice(0, 4 - n)]).heroes, 0);
    if (!(bows(1) === bows(2) && bows(2) > bows(3) && bows(3) > bows(4))) return 'one to four Bows deal ' + [1, 2, 3, 4].map(bows);
    return D.arenaDealt('ranked', EVEN.heroes, 1) !== D.arenaDealt('duel', EVEN.heroes, 1) || D.arenaDealt('flag', EVEN.heroes, 1) === D.arenaDealt('duel', EVEN.heroes, 1) ? 'a mode reads another mode’s damage' : null;
  },
  'AF-ENDS'({ F, D, P }) {
    for (const [mode, parties] of [['duel', [EVEN, RED]], ['last_party', [EVEN, RED, EVEN, RED]], ['duel', [four(['shield', 'shield', 'restoration', 'restoration']), four(['shield', 'shield', 'restoration', 'restoration'])]]]) {
      const f = F.arenaFight({ mode, parties, seed: 'ends' });
      if (f.ms > D.ARENA_MODES[mode].limitMs || f.ms <= 0) return mode + ' lasted ' + f.ms + ' ms';
      const first = f.places.filter((p) => p === 1).length;
      if (f.places.length !== parties.length || f.places.some((p) => !(p >= 1 && p <= parties.length)) || (f.winner === null) !== (first > 1) || (f.winner !== null && f.places[f.winner] !== 1)) return mode + ' places ' + f.places + ' with winner ' + f.winner;
      const t = P.arenaTally(f), fell = f.heroes.filter((h) => !h.alive).length, sum = (k) => t.reduce((n, r) => n + r[k], 0);
      if (t.length !== parties.length * 4 || sum('kills') !== fell) return mode + ' counts ' + sum('kills') + ' kills for ' + fell + ' fallen';
      if (sum('damage') !== sum('taken')) return mode + ' deals ' + sum('damage') + ' and takes ' + sum('taken');
    }
    return null;
  },
  'AF-FOUR'({ F }) {
    const won = [0, 0, 0, 0];
    for (let i = 0; i < N; i++) { const f = F.arenaFight({ mode: 'last_party', parties: [EVEN, EVEN, EVEN, EVEN], seed: 'four' + i }); if (f.winner !== null) won[f.winner]++; if (f.places.length !== 4) return 'no four places'; }
    return won.some((w) => w < N * 0.08 || w > N * 0.45) ? 'of ' + N + ' fights of four identical parties each door won ' + won : null;
  },
  async 'AF-BACK'({ F, D, P, film: view }) {
    const R = D.ARENA_MODES.deathmatch, V = await view();
    let won = 0;
    for (let i = 0; i < 8; i++) {
      const parties = [EVEN, i % 2 ? RED : EVEN], f = F.arenaFight({ mode: 'deathmatch', parties, seed: 'back' + i, keep: true });
      if (f.ms > R.limitMs || (f.why === 'score') !== Math.max(...f.score) >= R.toKills) return 'ended by ' + f.why + ' at ' + f.score + ' after ' + f.ms + ' ms';
      if (f.why === 'score') won++;
      const fell = new Map(f.events.filter((e) => e.type === 'kill').map((e) => [e.t, e.atMs - f.fromMs])), t = P.arenaTally(f);
      const deaths = [0, 1].map((n) => t.slice(n * 4, n * 4 + 4).reduce((s, r) => s + r.deaths, 0));
      /* (two may fall at the instant that wins it: 16 to 14 is a score, 15 kept from before that instant is not) */
      if (f.why === 'score' && (Math.max(...V.scoreAt(f, f.ms - 1)) >= R.toKills || f.ms !== Math.max(...f.events.filter((e) => e.type === 'kill').map((e) => e.atMs - f.fromMs)))) return 'played on to ' + f.score + ' after it was won';
      if (f.score[0] !== deaths[1] || f.score[1] !== deaths[0]) return 'score ' + f.score + ' for ' + deaths + ' deaths';
      for (let h = 0; h < 8; h++) {
        const l = f.lives.filter((x) => x.hero === h);
        for (let k = 1; k < l.length; k++) { const gap = l[k].atMs - fell.get(l[k - 1].id); if (!(gap >= R.backMs && gap <= R.backMs + 2000)) return 'hero ' + h + ' was back ' + gap + ' ms after a fall'; }
      }
      if (f.lives.length <= 8) return 'nobody came back';
      for (const s of f.snaps.slice(1, -1)) for (const l of f.lives) if (l.atMs === s.ms && (!s.units[l.id] || s.units[l.id][1] !== s.units[l.id][2])) return 'a hero came back hurt';
      if (i > 1) continue;
      const people = [0, 1, 2, 3].map((n) => ({ name: 'n' + n, outfit: null, colors: {}, glow: null })), film = V.filmOf({ mode: 'deathmatch', seed: 'back' + i, parties: parties.map((p) => ({ ...p, people })) }, { clock: () => 0 });
      const shown = V.scoreAt(film.fight, film.film.length);
      if (String(shown) !== String(f.score) || String(V.scoreAt(film.fight, 0)) !== '0,0') return 'the film counts ' + shown + ' of ' + f.score;
    }
    return won ? null : 'no fight of 8 was won before time was up';
  },
  async 'AF-FLAG'({ F, D, P, film: view }) {
    const R = D.ARENA_MODES.flag, stands = D.ARENA_FIELDS[R.field].stands, V = await view(), near = (e, [x, y]) => Math.max(Math.abs(e.x - x), Math.abs(e.y - y)) <= 1;
    let won = 0, waited = 0;
    for (let i = 0; i < 12; i++) {
      const f = F.arenaFight({ mode: 'flag', parties: [EVEN, i % 2 ? RED : EVEN], seed: 'flag' + i, keep: true }), at = { a: null, b: null }, caps = [0, 0], fell = new Map(f.events.filter((e) => e.type === 'kill').map((e) => [e.t, e.atMs]));
      const party = new Map(f.lives.map((l) => [l.id, f.heroes[l.hero].party]));
      for (const e of f.flags) {
        const was = at[e.side], n = e.side === 'a' ? 1 : 0;       // n: the party that carries this flag off
        if (e.what === 'take') { if (was && was.what === 'take') return 'a carried flag was taken'; if (party.get(e.u) !== n) return 'a party took its own flag'; at[e.side] = e; if (!was) e.from = e.atMs; }
        else if (e.what === 'drop') { if (!was || !(e.atMs - fell.get(was.u) >= 0 && e.atMs - fell.get(was.u) <= 2000)) return 'a flag fell and its carrier did not'; at[e.side] = e; }
        else if (e.what === 'home') { if (!was || was.what !== 'drop') return 'a flag went home from nowhere'; if (e.u === null) { if (e.atMs - was.atMs < D.ARENA_FLAG.lieMs) return 'a flag left lying went home after ' + (e.atMs - was.atMs) + ' ms'; } else if (party.get(e.u) === n) return 'the enemy sent a flag home'; at[e.side] = null; }
        else {
          if (!was || was.what !== 'take' || was.u !== e.u || !near(e, stands[n])) return 'a capture without a flag carried to the stand';
          if (at[e.side === 'a' ? 'b' : 'a']) return 'a capture while the party’s own flag was away';
          if (was.from && e.atMs - was.from < (24 / (3.2 * D.ARENA_FLAG.carryPm)) * 1e6) return 'a carrier crossed the yard in ' + (e.atMs - was.from) + ' ms';
          if (was.from && e.atMs - was.from > 20000) waited++;
          caps[n]++; at[e.side] = null;
        }
      }
      if (String(caps) !== String(f.score) || Math.max(...caps) > R.toFlags || (f.why === 'score') !== (Math.max(...caps) === R.toFlags)) return 'score ' + f.score + ' for captures ' + caps + ', ended by ' + f.why;
      const t = P.arenaTally(f);
      if ([0, 1].some((n) => t.slice(n * 4, n * 4 + 4).reduce((s, r) => s + r.flags, 0) !== caps[n])) return 'the captures are not the heroes’';
      if (f.why === 'score') won++;
      if (String(V.scoreAt(f, f.ms)) !== String(caps) || String(V.scoreAt(f, 0)) !== '0,0') return 'the film counts ' + V.scoreAt(f, f.ms) + ' of ' + caps;
      const take = f.flags.find((e) => e.what === 'take'), k = take.side === 'a' ? 0 : 1, on = V.flagsDrawn(f, take.atMs - f.fromMs, [{ unit: take.u, x: 20.5, y: 12 }])[k], before = V.flagsDrawn(f, take.atMs - f.fromMs - 1, [])[k];
      if (on.x !== 20.5 || !(on.hop > 0) || before.x !== stands[k][0]) return 'the film draws a taken flag at ' + on.x + ', ' + on.y;
    }
    const guards = { ...EVEN, heroes: EVEN.heroes.map((h) => ({ ...h, job: 'guard' })) };
    const stand = (hs) => hs.map((h) => h.job || D.ARENA_JOB_OF(h.weapon));   // the jobs as they are named, with no runner put in: only a test plays that
    const still = F.arenaFight({ mode: 'flag', parties: [guards, guards], seed: 'g', jobs: stand });
    if (still.ms !== D.ARENA_QUIET_MS || still.why !== 'time' || still.winner !== null) return 'two parties of guards stood ' + still.ms + ' ms';
    if (F.arenaFight({ mode: 'flag', parties: [guards, EVEN], seed: 'g', cut: () => true }) !== null) return 'a fight cut short was played on';
    if (F.arenaFight({ mode: 'flag', parties: [guards, EVEN], seed: 'g', jobs: stand }).flags.some((e) => e.side === 'b')) return 'a party of guards went for the flag';
    return !won ? 'no fight of 12 was won' : !waited ? 'no carrier ever waited for its own flag' : null;
  },
  'AF-RUNNER'({ F, D, P }) {
    const jobs = (weapons, job) => D.arenaJobs(four(weapons).heroes.map((h) => ({ ...h, ...(job ? { job } : {}) }))).join();
    const want = [[['crossbow', 'crossbow', 'crossbow', 'crossbow'], null, 'run,fight,guard,guard'], [['restoration', 'ranged', 'sword', 'club'], null, 'fight,guard,run,fight'], [['restoration', 'ranged', 'ranged', 'crossbow'], null, 'fight,run,guard,guard'],
      [['shield', 'ranged', 'sword', 'restoration'], null, 'run,guard,fight,fight'], [['shield', 'sword', 'ranged', 'restoration'], 'guard', 'run,fight,guard,guard'], [['restoration', 'restoration', 'restoration', 'restoration'], null, 'run,fight,fight,fight']];
    for (const [w, job, is] of want) if (jobs(w, job) !== is) return w + (job ? ' on ' + job : '') + ' do ' + jobs(w, job) + ', not ' + is;
    let caps = 0;
    for (const w of ['crossbow', 'ranged']) for (let i = 0; i < 4; i++) {
      const f = F.arenaFight({ mode: 'flag', parties: [four([w, w, w, w]), four([w, w, w, w])], seed: 'four' + i });
      if (P.arenaTally(f).some((r) => !(r.damage > 0))) return 'four of ' + w + ' against four: a hero never lands a hit';
      caps += f.score[0] + f.score[1];
    }
    return caps ? null : 'four ranged heroes against four never carry a flag home';
  },
  'AF-SLOW'({ F }) {
    const frost = { after: 'nearest', heroes: [['shield', 'gatehouse'], ['destruction', 'deep_frost'], ['ranged', 'long_shot'], ['restoration', 'withering']].map(([weapon, road]) => ({ weapon, road, target: 'leader' })) };
    let onTime = 0, late = 0;
    for (let i = 0; i < 40; i++) {
      const slow = new Set(), from = new Map();   // from: a slowed hero's last swing
      for (const e of F.arenaFight({ mode: 'duel', parties: [frost, four(['shield', 'club', 'javelin', 'restoration'])], seed: 's' + i }).events) {
        if (e.type === 'status_on' && e.status === 'chill') slow.add(e.t);
        if (e.type === 'status_off' && e.status === 'chill') slow.delete(e.t);
        if (e.type !== 'shot') continue;
        if (from.has(e.u)) { if (e.atMs - from.get(e.u) < 2600) onTime++; else late++; }
        if (slow.has(e.u)) from.set(e.u, e.atMs); else from.delete(e.u);
      }
    }
    /* (a walk to the next enemy keeps a few waiting) */
    return onTime + late < 20 ? 'only ' + (onTime + late) + ' swings by a slowed hero' : late > onTime / 4 ? late + ' of ' + (onTime + late) + ' slowed heroes swung again late' : null;
  },
  'AF-FADE'({ S, D }) {
    const A = D.ARENA_FIGHT;
    if (S.fadeAt(A.fadeFromMs) !== 1000 - A.healPm || S.fadeAt(0) !== 1000 - A.healPm) return 'healing fades before its time';
    if (!(S.fadeAt(A.fadeFromMs + 10000) > 1000 - A.healPm)) return 'healing never fades';
    if (S.fadeAt(A.fadeFromMs + 1000) - (1000 - A.healPm) > A.fadePerSecPm) return 'healing falls off at once when it starts to fade';
    return S.fadeAt(10 ** 9) > A.fadeMostPm ? 'healing fades past its most' : null;
  },
  'AF-FREE'({ F }) {
    const rich = { ...EVEN, heroes: EVEN.heroes.map((h) => ({ ...h, level: 99, gold: 1e9, equipment: { weapon: 'steel_sword' }, skills: { melee: 1e9 }, hp: 1e6 })) };
    return said(F.arenaFight({ mode: 'duel', parties: [rich, RED], seed: 'free' })) === said(F.arenaFight({ mode: 'duel', parties: [EVEN, RED], seed: 'free' })) ? null : 'what a pick claims of its hero moved the fight';
  },
  'AF-TREES'({ F, D, S, A, T }) {
    const at = { shield: 0, restoration: 3 }, big = (road) => Object.values(A.ABILITIES).find((a) => a.tree === road).id, trees = T.ROADS.filter((r) => D.ARENA_KITS[r.weapon]);
    const play = (weapon, road, seed) => { const heroes = EVEN.heroes.map((h) => ({ ...h })), k = at[weapon] ?? 1; heroes[k] = { weapon, road, target: 'leader' };
      const f = F.arenaFight({ mode: 'duel', parties: [{ ...EVEN, heroes }, RED], seed: 'tree' + seed }); return f.events.filter((e) => e.type === 'cast' && e.u === k + 1 && A.isUltimate(e.ability)).map((e) => ({ id: e.ability, ms: e.atMs - f.fromMs })); };
    for (const r of trees) {
      let used = [];
      for (let i = 0; i < 40 && !used.length; i++) used = play(r.weapon, r.id, i);
      if (!used.length) return r.id + ' never used ' + big(r.id) + ' in 40 fights';
      if (used.some((u) => u.id !== big(r.id))) return r.id + ' used ' + used.map((u) => u.id);
      if (used[0].ms < D.ARENA_FIGHT.ultimateMs) return big(r.id) + ' was used at ' + used[0].ms + ' ms';
      /* a long duel may see it again, never before its cooldown (a Talent shortens some) */
      if (used.some((x, i) => i && x.ms - used[i - 1].ms < 0.7 * A.ABILITIES[big(r.id)].cdMs)) return big(r.id) + ' was used at ' + used.map((x) => x.ms) + ' ms';
    }
    if (JSON.stringify(F.arenaRoads({ weapon: 'club', road: 'pathfinder' })) !== JSON.stringify(F.arenaRoads({ weapon: 'club' }))) return 'a hammer walks a Bow’s tree';
    const most = D.ARENA_FIGHT.heldMs, u = { statuses: [{ s: 'toad', left: 14000 }, { s: 'chill', left: 14000 }] };
    S.cutHolds([u]);
    if (u.statuses[0].left !== most || u.statuses[1].left !== 14000) return 'a toad for 14 s and a chill read ' + u.statuses.map((x) => x.left);
    const deal = (road) => D.arenaDealt('duel', [{ weapon: 'shield', road }], 0);
    return deal('vanguard') <= deal('shieldwall') || deal('nonsense') !== deal('gatehouse') ? 'a tree’s own share of the damage is not read' : null;
  },
  'AF-PARTY'({ P }) {
    const h = (slot, o) => ({ slot, weapon: 'spirit_blades', target: 'leader', ...o }), ok = { after: 'nearest', heroes: [h(0), h(1), h(2, { road: 'true_flight' }), h(5, { job: 'guard' })] };
    const r = P.readParty({ ...ok, gold: 5, heroes: ok.heroes.map((x) => ({ ...x, level: 99 })) });
    if (JSON.stringify(r) !== JSON.stringify({ heroes: ok.heroes.map((x) => ({ slot: x.slot, weapon: x.weapon, target: x.target, job: x.job || 'fight', road: x.road || 'pinwheel' })), after: 'nearest' })) return 'a good party reads ' + JSON.stringify(r);
    const bad = [null, [], 'x', {}, { ...ok, after: 'constructor' }, { ...ok, heroes: ok.heroes.slice(1) }, { ...ok, heroes: [...ok.heroes, h(4)] }, ...[h(0), h(6), h(-1), h(1.5), h('3'), h(3, { weapon: 'toString' }), h(3, { weapon: 'fist' }), h(3, { target: '__proto__' }), h(3, { job: 'toString' }), h(3, { road: 'pathfinder' }), h(3, { road: 'toString' }), h(3, { road: 7 }), null]
      .map((x) => ({ ...ok, heroes: [h(0), h(1), h(2), x] }))];
    const took = bad.findIndex((b) => P.readParty(b) !== null);
    return took >= 0 ? 'took ' + JSON.stringify(bad[took]) : null;
  },
};

const STEP = 'src/core/hunt/arena-step.js', FLAGS = 'src/core/hunt/arena-flags.js', PARTY = 'src/core/arena/party.js', FIGHT = 'src/core/arena/fight.js';
const mutants = [
  { name: 'the first party always acts first, whole', case: 'AF-EVEN', edits: [[STEP, '  w.units = units; staleIndex(inst);', '  w.units = all.flat(); staleIndex(inst);']] },
  { name: 'the leader goes for its nearest', case: 'AF-LEAD', edits: [['src/core/hunt/targeting.js', 'if (isPlaced(u) && leaderFor(inst, u) === u) return ORDER.weakest();', '']] },
  { name: 'four alike deal as one', case: 'AF-LEAD', edits: [['src/data/arena.js', '1000, 1000, 1000, 950, 850', '1000, 1000, 1000, 1000, 1000']] },
  { name: 'a kept fight draws other dice', case: 'AF-SAME', edits: [[FIGHT, "hashSeed('arena', seed)", "hashSeed('arena', seed + keep)"]] },
  { name: 'the winner is the first of the best', case: 'AF-ENDS', edits: [[FIGHT, 'winner: best.length === 1 ? best[0] : null', 'winner: 0']] },
  { name: 'a kill is nobody’s', case: 'AF-ENDS', edits: [[PARTY, 'if (from) from.kills++;', '']] },
  { name: 'a slowed hero hits for less and swings late too', case: 'AF-SLOW', edits: [['src/core/hunt/damage.js', '    restart(u, inst);\n    let landed = false;', '    restart(u);\n    let landed = false;']] },
  { name: 'healing fades from the first blow', case: 'AF-FADE', edits: [[STEP, '(ms - f.fadeFromMs)', 'ms']] },
  { name: 'healing fades without end', case: 'AF-FADE', edits: [[STEP, 'Math.min(f.fadeMostPm, ', 'Math.max(0, ']] },
  { name: 'a pick brings its own gear', case: 'AF-FREE', edits: [[FIGHT, "roads, level: ARENA_LEVEL });", "roads, level: ARENA_LEVEL });\n  if (pick.skills) Object.assign(skills, pick.skills);"]] },
  { name: 'the fallen are back at once', case: 'AF-BACK', edits: [[FIGHT, 'out.set(i, at + rules.backMs)', 'out.set(i, at)']] },
  { name: 'the fallen come back as they fell', case: 'AF-BACK', edits: [[FIGHT, 'syncParty(world, mates); whole(back);', 'syncParty(world, mates); back.hp = 1;']] },
  { name: 'a death counts for the side that fell', case: 'AF-BACK', edits: [[FIGHT, '++score[by] >=', '++score[1 - by] >=']] },
  { name: 'the fight goes on past the last kill', case: 'AF-BACK', edits: [[FIGHT, 'if (wonMs !== null) { ms = wonMs;', 'if (false) { ms = wonMs;']] },
  { name: 'the film counts every fall for one side', case: 'AF-BACK', edits: [['src/hunt-view/arena-film.js', 'by !== party.get(e.t)) out[by]++', 'by !== party.get(e.t)) out[0]++']] },
  { name: 'a capture with the own flag away', case: 'AF-FLAG', edits: [[FLAGS, ' && a.flags[foe].by === null && a.flags[foe].downMs === null', '']] },
  { name: 'two parties of guards stand out the time', case: 'AF-FLAG', edits: [['src/core/arena/fight.js', ' && !quiet()', '']] },
  { name: 'a carrier runs as fast as ever', case: 'AF-FLAG', edits: [[FLAGS, 'u.speed = Math.floor((u.speed * ARENA_FLAG.carryPm) / 1000);', '']] },
  { name: 'a flag left lying goes home at once', case: 'AF-FLAG', edits: [[FLAGS, 'ms - f.downMs >= ARENA_FLAG.lieMs', 'ms - f.downMs >= 0']] },
  { name: 'four guards are left on guard', case: 'AF-RUNNER', edits: [['src/data/arena.js', "  jobs[order[0]] = 'run';\n", '']] },
  { name: 'the healer runs first', case: 'AF-RUNNER', edits: [['src/data/arena.js', "=== 'restoration' ? 2 : 0", "=== 'restoration' ? 0 : 0"]] },
  { name: 'one runner alone against three guards', case: 'AF-RUNNER', edits: [['src/data/arena.js', "jobs[order[1]] = 'fight'", "jobs[order[1]] = 'guard'"]] },
  { name: 'a guard goes for the flag', case: 'AF-FLAG', edits: [[FLAGS, "u.job === 'run' && theirs", "u.job !== 'fight' && theirs"]] },
  { name: 'the film leaves a taken flag on its stand', case: 'AF-FLAG', edits: [['src/hunt-view/arena-film.js', "last.what === 'home' ||", "last.what === 'take' || last.what === 'home' ||"]] },
  { name: 'an Ultimate Ability waits for a hunt', case: 'AF-TREES', edits: [[FIGHT, 'return x ? { ...s, conditions: x.when, join: \'and\' } : s;', 'return s;']] },
  { name: 'an Ultimate Ability opens the fight', case: 'AF-TREES', edits: [[FIGHT, 'atMs + ARENA_FIGHT.ultimateMs', 'atMs']] },
  { name: 'every pick is on its weapon’s first tree', case: 'AF-TREES', edits: [[FIGHT, 'own && own.weapon === weapon ?', 'false ?']] },
  { name: 'a toad for fourteen seconds', case: 'AF-TREES', edits: [[STEP, '{ ...st, left: ARENA_FIGHT.heldMs }', 'st']] },
  { name: 'a tree of another weapon is taken', case: 'AF-PARTY', edits: [[PARTY, 'r && r.weapon === h.weapon', 'r']] },
  { name: 'one hero four times', case: 'AF-PARTY', edits: [[PARTY, ' || heroes.some((o) => o.slot === h.slot)', '']] },
];

const R = makeReport('hunt-core/arena');
const M0 = await load(ROOT);
for (const [cn, fn] of Object.entries(cases)) {
  let why = null;
  try { why = await fn(M0); } catch (e) { why = 'threw ' + (e && e.stack || e); }
  R.ok(!why, cn + ': ' + why);
}
casesDone(R);
for (const mu of process.argv.includes('--no-mutate') ? [] : mutants) {
  const p = plant(mu.edits, mu.case === 'AF-BACK' || mu.case === 'AF-FLAG' ? ['src'] : []);
  try {
    let why = null;
    try { why = await cases[mu.case](await load(p.root)); } catch (e) { why = 'threw ' + e.message; }
    R.ok(caughtBy(why), 'mutant "' + mu.name + '" was NOT caught by ' + mu.case + missWhy(why));
  } finally { p.done(); }
}
if (!R.fails.length) console.log('  ' + Object.keys(cases).length + ' cases, ' + (process.argv.includes('--no-mutate') ? 'no mutant run' : mutants.length + ' mutants caught'));
R.finish();
