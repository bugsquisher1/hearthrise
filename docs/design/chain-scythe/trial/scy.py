# scy.py <scratch> <tree>: THE CHAIN SCYTHE'S TRIAL, laid over a THROWAWAY copy of the game. Never run on the clone.
import sys,os; S=sys.argv[1]; T=sys.argv[2]; sys.path.insert(0,S); from ed import *
assert '/snap-' in T.replace('\\','/'); os.chdir(T)
N="[{ metric: 'in_fight', op: 'eq', value: true }]"; R2="[{ metric: 'enemies_in_aoe', op: 'gte', value: 2 }]"
rows="""
  /* TRIAL: the Chain Scythe */
  ab({ id: 'reap', n: 'Reap', type: 'control', disciplines: ['club'], lane: 'offense', cdMs: 12000, mana: 10, target: 'enemy', reach: 6, drags: 3, hitPm: 350, trigger: %(N)s }),
  ab({ id: 'long_cut', n: 'Long Cut', type: 'primary', disciplines: ['club'], lane: 'offense', cdMs: 7000, mana: 6, target: 'enemy', reach: 3, hitPm: 800 }),
  ab({ id: 'far_hook', n: 'Far Hook', type: 'primary', disciplines: ['club'], lane: 'offense', cdMs: 7000, mana: 6, target: 'enemy', reach: 5, drags: 1, any: true, hitPm: 600 }),
  ab({ id: 'full_circle', n: 'Full Circle', type: 'area', disciplines: ['club'], lane: 'offense', cdMs: 8000, mana: 8, target: 'ring', maxHits: 8, hitPm: 500, vsStatus: { status: 'pulled', pm: 1600 }, trigger: %(R2)s }),
  ab({ id: 'harvest_ring', n: 'Harvest Ring', type: 'area', disciplines: ['club'], lane: 'offense', cdMs: 8000, mana: 8, target: 'ring', maxHits: 8, hitPm: 450, hastensReap: 1000, trigger: %(R2)s }),
  ab({ id: 'shackle', n: 'Shackle', type: 'control', disciplines: ['club'], lane: 'offense', cdMs: 14000, mana: 10, target: 'enemy', reach: 3, status: 'shackled', links: true, trigger: %(N)s }),
  ab({ id: 'tangle', n: 'Tangle', type: 'control', disciplines: ['club'], lane: 'support', cdMs: 14000, mana: 10, target: 'self', readiesFor: 'tangle', trigger: %(N)s }),
  ab({ id: 'gather_in', n: 'Gather In', type: 'recovery', disciplines: ['club'], lane: 'support', cdMs: 14000, mana: 10, target: 'self', readiesFor: 'gather', healsEach: 25, trigger: %(N)s }),
  ab({ id: 'last_sheaf', n: 'Last Sheaf', type: 'recovery', disciplines: ['club'], lane: 'support', cdMs: 14000, mana: 10, target: 'self', readiesFor: 'sheaf', shieldsEach: 30, trigger: %(N)s }),
"""%dict(N=N,R2=R2)
a="  ab({ id: 'crack_plate', n: 'Crack Plate',"; ed('src/data/abilities.js',(a,rows+a))
a="  last_page: Object.freeze({ id: 'last_page',"
k="  last_page: Object.freeze({ combine: 'strongest' }),"
ed('src/data/statuses.js',(k,"  pulled: Object.freeze({ combine: 'strongest' }),\n  shackled: Object.freeze({ combine: 'strongest' }),\n"+k),(a,"  pulled: Object.freeze({ id: 'pulled', name: 'Pulled', key: 'pulled', hidden: true, durationMs: 6000, maxStacks: 1 }),\n  shackled: Object.freeze({ id: 'shackled', name: 'Shackled', key: 'shackled', hidden: true, durationMs: 8000, maxStacks: 1 }),\n"+a))
v=rd('src/data/statuses.js'); assert v.count('  if (!fx.length) out.push(')==1; wr('src/data/statuses.js',v.replace('  if (!fx.length) out.push(',"  if (!fx.length && row.id !== 'pulled' && row.id !== 'shackled') out.push("))
f='src/core/hunt/abilities.js'
ed(f,("import { landHit, PIPE_TOP, AGAIN } from './damage.js';","import { landHit, PIPE_TOP, AGAIN } from './damage.js';\nimport { walkable, tileKey } from './grid.js';\nimport { leashAllows } from './leash.js';\nimport { clearGoal, occupancy } from './movement.js';\nimport { trackStep } from './events.js';"),
("/* The target an ability would take now, or null (AB-03).","""/* TRIAL: what a pull may take, the archers and casters first, then the farthest: never a boss, a Brute, or what already stands beside the hero */
const LAB = (globalThis.SCY ||= { casts: 0, pulled: 0, ranged: 0, noTile: 0, link: 0, heal: 0, shield: 0, tangled: 0, circle: 0, onPulled: 0 });
const roleIs = (inst, m, id) => monsterRoleOf(inst, m) === MONSTER_ROLES[id];
const isShooter = (inst, m) => roleIs(inst, m, 'shooter') || roleIs(inst, m, 'caster');
const heavy = (inst, m) => roleIs(inst, m, 'brute') || roleIs(inst, m, 'warder') || m.named === true || m.boss === true || !!(m.phases);
const pullable = (inst, u, row, cx) => engaged(inst, u).filter((m) => m.alive && !ignores(cx && cx.slot, m) && !heavy(inst, m) && cheb(u, m) > 1 && dist2(u, m) <= row.reach * row.reach && los(inst.grid, u, m))
  .sort((a, b) => (isShooter(inst, b) - isShooter(inst, a)) || (dist2(b, u) - dist2(a, u)) || (a.id - b.id));
function dragTo(inst, u, m, sc) {
  occupancy(inst);
  let best = null;
  for (let r = 1; r <= 2 && !best; r++) for (let y = u.y - r; y <= u.y + r; y++) for (let x = u.x - r; x <= u.x + r; x++) {
    if (cheb({ x, y }, u) !== r || !walkable(inst.grid, x, y) || !leashAllows(inst, m, x, y)) continue;
    const k = tileKey(inst.grid, x, y);
    if ((inst.occ.mon.get(k) && inst.occ.mon.get(k) !== m) || (inst.occ.hero.get(k) || 0) > 0 || !los(inst.grid, u, { x, y })) continue;
    const d = dist2({ x, y }, m);
    if (!best || d < best.d) best = { x, y, d };
  }
  if (!best) { LAB.noTile++; return false; }
  m.x = best.x; m.y = best.y; m.fx = m.x; m.fy = m.y; m.prog = 0; m.queued = false; clearGoal(m);
  occupancy(inst); sc.track(trackStep(m.id, m.x, m.y, sc.atMs));
  return true;
}
const ready = (u, k, atMs) => !!u.cds && u.cds['~n:' + k] > atMs;
const spendReady = (u, k) => { u.cds = Object.assign({}, u.cds, { ['~n:' + k]: 0 }); };

/* The target an ability would take now, or null (AB-03)."""),
("    case 'enemy': {\n","""    case 'enemy': {
      if (row.drags) { const p = pullable(inst, hero, row, cx); if (p.length) return p[0]; if (!row.any) return null; }
      if (row.reach) {
        const far = mons.filter((m) => dist2(hero, m) <= row.reach * row.reach && los(inst.grid, hero, m) && !ignores(cx && cx.slot, m)).sort(byPreference(hero));
        if (row.links) return far.length >= 2 && !far.some((m) => holds(m, 'shackled')) ? far[0] : null;
        return far[0] || null;
      }
"""),
("    case 'self': if (row.selfStatus && readies","    case 'self': if (row.readiesFor) return ready(hero, row.readiesFor, sc.atMs) ? null : hero;\n      if (row.selfStatus && readies"),
("    case 'enemy':\n      for (let i = 0;","""    case 'enemy':
      if (row.drags) {
        const pulls = pullable(inst, u, row, null).slice(0, row.drags), all = pulls.length ? pulls : [t], tangle = row.id === 'reap' && ready(u, 'tangle', sc.atMs);
        LAB.casts++; hitTag.area = all.length;
        for (const m of all) {
          const was = isShooter(inst, m);
          strike(m);
          if (!m.alive || !pulls.includes(m)) continue;
          if (dragTo(inst, u, m, sc)) { LAB.pulled++; if (was) LAB.ranged++; applyStatus(inst, m, statusRow('pulled'), { u: u.id, maxHit: 1, runeTier: 1 }, sc); }
          if (tangle) { m.swingLeftMs = Math.max(0, int(m.swingLeftMs)) + 2000; LAB.tangled++; }
        }
        if (tangle) spendReady(u, 'tangle');
        break;
      }
      if (row.links) {
        afflict(t);
        const o = engaged(inst, u).filter((m) => m !== t && m.alive && cheb(m, t) <= 4).sort((a, b) => (int(b.hp) - int(a.hp)) || (a.id - b.id))[0];
        if (o) afflict(o);
        break;
      }
      for (let i = 0;"""),
("      /* how many it covers, on each of its blows (a worn Trait's","""      if (row.id === 'full_circle') { LAB.circle += reached.length; LAB.onPulled += reached.filter((m) => holds(m, 'pulled')).length; }
      if (row.hastensReap) { const at = readyAt(u.cds, 'reap'); if (at > sc.atMs) u.cds = Object.assign({}, u.cds, { reap: Math.max(sc.atMs, at - row.hastensReap * reached.length) }); }
      if (row.target === 'ring') {
        const party = allies(inst, u).filter((a) => a.alive), n = Math.min(5, reached.length);
        if (ready(u, 'gather', sc.atMs)) { spendReady(u, 'gather'); for (const a of party) { const got = Math.max(0, Math.min(healTaken(a, Math.floor((int(a.maxHp) * ABILITIES.gather_in.healsEach * n) / 1000)), int(a.maxHp) - int(a.hp))); a.hp = int(a.hp) + got; LAB.heal += got; if (got) sc.emit(makeEvent('heal', sc.atMs, { u: u.id, t: a.id, amount: got, ability: 'gather_in' })); } }
        if (ready(u, 'sheaf', sc.atMs)) { spendReady(u, 'sheaf'); for (const a of party) { const w = Math.floor((int(a.maxHp) * ABILITIES.last_sheaf.shieldsEach * n) / 1000); offerShield(sc, u, a, w); LAB.shield += w; } }
      }
      /* how many it covers, on each of its blows (a worn Trait's"""),
("    case 'self':\n      to = u;","    case 'self':\n      if (row.readiesFor) { u.cds = Object.assign({}, u.cds || {}, { ['~n:' + row.readiesFor]: sc.atMs + 12000 }); break; }\n      to = u;"))
ed('src/core/hunt/damage.js',("  if ((r.killed || r.felled) && isMonster(target)) burstOf(inst, sc, target);","""  if ((r.killed || r.felled) && isMonster(target)) burstOf(inst, sc, target);
  if (r.dmg > 0 && isMonster(target) && !(ability && ability.id === 'shackled') && Array.isArray(target.statuses)) {
    const st = target.statuses.find((s) => s.s === 'shackled' && s.left > 0);
    const o = st && inst.world.units.find((m) => m !== target && m.alive === true && isMonster(m) && Array.isArray(m.statuses) && m.statuses.some((s) => s.s === 'shackled' && s.left > 0 && s.src === st.src));
    if (o) { const n = Math.floor((r.dmg * (globalThis.SCY_LINK || 350)) / 1000); if (n > 0) { if (globalThis.SCY) globalThis.SCY.link += n; landHit(inst, sc, inst.world.units.find((x) => x.id === st.src) || source, o, n, null, { id: 'shackled', dot: true, exact: true }); } }
  }"""))
# the lab knows the seat: a hammer hero in the hammer's gear with the scythe's bar
p=S+'/jav/lib5.mjs'; s=rd(p)
if 'scythe' not in s:
    s=s.replace("export const BASE={banner:'hammer',","export const BASE={scythe:'hammer',banner:'hammer',").replace("export const ROLE={","export const ROLE={scythe:'melee_dps',").replace("const MAIN={","const MAIN={scythe:'melee',").replace("const F={","const F={scythe:[1.08,.52],").replace("export const NEW={","export const NEW={scythe:['reap','shackle','full_circle','gather_in','long_cut'],scythe_l:['tangle','reap','harvest_ring','last_sheaf','far_hook'],scythe_n:['shackle','full_circle','gather_in','long_cut'],")
    s=s.replace("export const FULL={","export const FULL={scythe:['turning_cut'],").replace("export const DEF={","export const DEF={scythe:['turning_cut'],"); wr(p,s)
p=S+'/jav/one5.mjs'; s=rd(p)
if 'globalThis.SCY' not in s: wr(p,s.replace("else console.log(JSON.stringify({...a,...r,cc,","else console.log(JSON.stringify({...a,...r,cc,scy:globalThis.SCY,"))
