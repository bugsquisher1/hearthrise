/* THE EFFECT LAB: one hero's hunt in the real settle, and the same instant again with ONE thing changed on that hero.

   paired(): the hunt plays in short windows. Before each one, the settle runs once as it is and once with the change, from one copy of the
   same world on the same secret, and the two timelines are read side by side until they part. Every blow both of them landed is the same
   blow (same instant, same rolls), so the summed amounts give the change's exact size with none of a fight's luck in it.
   pairs     beside the sums, every pair of blows itself: S[name].pairs[sum] = [[as it is, changed, ability], ...]. With `state`, what no blow says too,
             read off the two worlds a window ends in: how long an ability of the hero's rests ('rest'), how long a status it laid runs ('lasts'),
             and the most Health it and its allies have ('hp', 'allyHp').
             With `each(name, { a, b, A, B, me, ids, outA, outB })` a window's two event lists, the units it ends in and what the settle hands the hero are handed over instead, and nothing is summed.
   rates(): the whole hunt played with the change, for what a single blow can't show (time, mana, casts, uses, kills).

   A change is a set of play-ground.mjs opts laid over the base for the hero in `seat` (equipment, learned, traits, signature, wornImbues...). */
import { pathToFileURL } from 'node:url';
import { loadPlay } from './play-ground.mjs';

const BLOWS = new Set(['dmg', 'heal', 'miss', 'cast', 'kill', 'shield', 'eat', 'drink']);
const keyOf = (e) => e.type + '|' + e.atMs + '|' + e.u + '|' + (e.t ?? '') + '|' + (e.ability ?? '');

export async function loadLab(root) {
  const P = await loadPlay(root);
  const seatOpts = (base, change, seat) => {
    const o = { ...base };
    for (const [k, v] of Object.entries(change)) {
      const was = base[k];
      /* per-hero opts are (role, seat) -> value: the change speaks for its own seat only */
      if (['equipment', 'learned', 'traits', 'signature', 'wornImbues', 'bar', 'start', 'options', 'session', 'bag'].includes(k)) {
        o[k] = (r, i, L) => (i === seat ? (typeof v === 'function' ? v(r, i, L) : v) : typeof was === 'function' ? was(r, i, L) : was ?? null);
        if (k === 'equipment') o[k] = (r, i, L) => (i === seat ? (typeof v === 'function' ? v(r, i, L) : v) : typeof was === 'function' ? was(r, i, L) : was ?? P.kitFor(L, r));
      } else o[k] = v;
    }
    return o;
  };
  const W = await import(new URL('src/core/hunt/world-state.js', pathToFileURL(root + '/')).href);
  const HANDED = ['equipment', 'hero', 'heroAt', 'heroOver', 'perks', 'buffs', 'skills', 'levelXp', 'heroLevel'];
  /* What a pair of blows is filed under. `me` the hero with the change, `ally` any other hero, `foe` a monster. */
  const SUMS = ['dealt', 'taken', 'healed', 'gotHeal', 'shield', 'mana', 'food', 'allyDealt', 'allyTaken', 'allyGot', 'allyFood'];
  const pct = (r) => (r[0] > 0 ? (r[1] / r[0] - 1) * 100 : null);
  /** `changes` { name: change }; a change with `against: name` is read beside that change in place of the hunt as it is. Answers { run, table }: a row a change,
      the percent each sum moved and how many blows it counts, `moved` the same over the blows the change touched alone, `by` my damage by ability. */
  function paired({ hunt, L, roles, seat = 0, base = {}, changes, spanMs = 600000, windowMs = 2000, force = null, state = false, each = null }) {
    const opts = { holdLevel: true, plan: { risk: 'steady', danger: 1 }, ...base, spanMs, windowMs };
    const names = Object.keys(changes);
    const alt = Object.fromEntries(names.map((n) => { const { against, ...c } = changes[n]; return [n, P.run(hunt, L, roles, { ...seatOpts(opts, c, seat), membersOnly: true })[seat]]; }));
    const S = Object.fromEntries(names.map((n) => [n, { sums: Object.fromEntries(SUMS.map((k) => [k, [0, 0, 0]])), moved: {}, by: {}, pairs: {}, maxHp: [0, 0, 0], parted: 0 }]));
    let ask = null, accrue = null;
    /* `force(world)`: every window opens on this scene instead (the party hurt, the mana low, a status on), for both sides of the pair */
    const scene = (w) => { if (!force || !w) return w; const x = W.decode(typeof w === 'string' ? JSON.parse(w) : w); force(x); return typeof w === 'string' ? W.encodeText(x) : W.encode(x); };
    const unitsOf = (r) => new Map(W.decode(typeof r.world === 'string' ? JSON.parse(r.world) : structuredClone(r.world)).units.map((u) => [u.id, u]));
    const stateOf = (a0, b0, me, ids, pair) => {
      const A = unitsOf(a0), B = unitsOf(b0), end = a0.settledTo, ends = b0.settledTo;
      if (end !== ends) return;
      for (const id of ids) if (A.has(id) && B.has(id)) pair(id === me ? 'hp' : 'allyHp', A.get(id).maxHp, B.get(id).maxHp, null);
      const cast = new Map(a0.events.filter((e) => e.type === 'cast' && e.u === me).map((e) => [e.ability, e.atMs]));
      for (const [ab, at] of cast) { const x = (A.get(me)?.cds || {})[ab], y = (B.get(me)?.cds || {})[ab]; if (x > at && y > at) pair('rest', x - at, y - at, ab); }
      const laid = new Map(a0.events.filter((e) => e.type === 'status_on').map((e) => [e.t + ' ' + e.status, e]));
      for (const e of laid.values()) {
        const of = (m) => (m.get(e.t)?.statuses || []).filter((x) => x.s === e.status && x.src === me).at(-1);
        const x = of(A), y = of(B);
        if (x && y) pair('lasts', x.left + end - e.atMs, y.left + end - e.atMs, e.status);
      }
    };
    const play = (over) => accrue({ ...ask, instance: { ...ask.instance, world: scene(ask.instance.world) },
      members: ask.members.map((m, i) => ({ ...m, huntSession: structuredClone(m.huntSession), ...(i === seat && over ? Object.fromEntries(HANDED.filter((k) => k in over).map((k) => [k, over[k]])) : {}) })) });
    const run = P.run(hunt, L, roles, { ...opts, beforeWindow: (a, f) => { ask = { ...a, instance: { ...a.instance } }; accrue = f; }, onWindow: (out, members) => {
      const ids = members.map((m) => m.unitId).filter((x) => x !== null), me = members[seat].unitId;
      if (me === null) return;
      const real = force ? play(null) : out;
      if (!real.accrued) return;
      const seen = Object.fromEntries(names.map((n) => [n, play(alt[n])]));
      for (const n of names) {
        const s = S[n], a0 = changes[n].against ? seen[changes[n].against] : real, b0 = seen[n];
        if (!a0.accrued || !b0.accrued) continue;
        if (each) { each(n, { a: a0.events, b: b0.events, A: unitsOf(a0), B: unitsOf(b0), me, ids, outA: a0.members[seat], outB: b0.members[seat] }); continue; }
        const A = a0.events.filter((e) => BLOWS.has(e.type)), B = b0.events.filter((e) => BLOWS.has(e.type));
        const pair = (k, x, y, what) => { (s.pairs[k] ||= []).push([x, y, what]); };
        let whole = A.length === B.length;
        for (let i = 0; i < A.length && i < B.length; i++) {
          const a = A[i], b = B[i];
          if (keyOf(a) !== keyOf(b)) { s.parted++; whole = false; break; }
          const file = (k, x, y) => { if (!(x > 0)) return; pair(k, x, y, a.ability || 'basic'); for (const r of [s.sums[k], ...(x !== y ? [s.moved[k] ||= [0, 0, 0]] : [])]) { r[0] += x; r[1] += y; r[2]++; } };
          const mine = a.u === me, ally = !mine && ids.includes(a.u), atMe = a.t === me, atAlly = !atMe && ids.includes(a.t);
          if (a.type === 'dmg') {
            if (a.max && b.max && atMe) { s.maxHp[0] += a.max; s.maxHp[1] += b.max; s.maxHp[2]++; }
            if (a.hp <= 0 || b.hp <= 0) continue; /* a killing blow is cut to what was left */
            if (mine) { file('dealt', a.amount, b.amount); const r = s.by[a.ability || 'basic'] ||= [0, 0, 0]; r[0] += a.amount; r[1] += b.amount; r[2]++; }
            if (ally) file('allyDealt', a.amount, b.amount);
            if (atMe) file('taken', a.amount, b.amount);
            if (atAlly) file('allyTaken', a.amount, b.amount);
          } else if (a.type === 'heal' || a.type === 'shield') {
            const k = a.type === 'shield' ? 'shield' : 'healed';
            if (mine && (a.ability || k === 'shield')) file(k, a.amount, b.amount);
            if (atMe && a.type === 'heal') file('gotHeal', a.amount, b.amount);
            if (atAlly && a.type === 'heal') file('allyGot', a.amount, b.amount);
          } else if (a.type === 'cast') { if (mine) file('mana', a.mana, b.mana); }
          else if (a.type === 'eat' || a.type === 'drink') file(mine ? 'food' : 'allyFood', a.amount, b.amount);
        }
        if (state && whole) stateOf(a0, b0, me, ids, pair);
      }
    } });
    const flat = (o) => Object.fromEntries(Object.entries(o).filter(([, r]) => r[2]).map(([k, r]) => [k, [pct(r), r[2]]]));
    return { run, S, table: Object.fromEntries(names.map((n) => { const s = S[n], u = s.sums;
      return [n, { dealt: pct(u.dealt), nDealt: u.dealt[2], taken: pct(u.taken), nTaken: u.taken[2], healed: pct(u.healed), nHealed: u.healed[2], gotHeal: pct(u.gotHeal), nGot: u.gotHeal[2],
        all: flat(u), moved: flat(s.moved), by: flat(s.by), maxHp: pct(s.maxHp), parted: s.parted }]; })) };
  }
  function rates({ hunt, L, roles, seat = 0, base = {}, change = {}, spanMs = 1800000, windowMs = 60000 }) {
    const opts = { holdLevel: true, plan: { risk: 'steady', danger: 1 }, ...base, spanMs, windowMs };
    const c = {}, bump = (k, v = 1) => { c[k] = (c[k] || 0) + v; };
    const run = P.run(hunt, L, roles, { ...seatOpts(opts, change, seat), onWindow: (out, members) => {
      const me = members[seat].unitId || (out.members[seat] && out.members[seat].hunt.unit_id);
      for (const e of out.events) {
        if (e.u === me) { bump(e.type + (e.ability ? ':' + e.ability : '')); if (e.amount && e.type !== 'xp') bump('sum:' + e.type, e.amount); if (e.mana) bump('mana:' + e.type, e.mana); }
        if (e.t === me && e.type === 'dmg') { bump('taken', e.amount); bump('takenN'); }
        if (e.type === 'kill') bump('kills'); if (e.type === 'status_on') bump('on:' + e.status);
      }
    } });
    return { c, run };
  }
  /* THE SET A HERO AT LEVEL `L` BUYS OR FINDS PLAIN: the highest plain piece of its weapon and armor line its Level wears, slot by slot (kitFor stops at the
     fourth tier). At the top grounds a blow is hundreds of health, so one blow's change reads to a tenth of a percent. */
  const { disciplineOf, wornRoleKey } = await import(new URL('src/data/hunt-roles.js', pathToFileURL(root + '/')).href);
  const plainKeys = new Set(['bane', 'resistPm', 'jewelPerks', 'mightPm', 'meleePlus', 'rangedPlus', 'magicPlus', 'defensePlus', 'cut', 'levelsUp', 'towerKey', 'catacombTier', 'event', 'bop', 'steadyPm']);
  const LINE = { tank: ['plate', 'shield'], melee_dps: ['plate', 'hammer'], hatchets: ['plate', 'hatchets'], scythe: ['plate', 'scythe'], fists: ['leather', 'fists'], ranger: ['leather', 'bow'], crossbow: ['leather', 'crossbow'],
    skirmisher: ['leather', 'javelin'], mage: ['cloth', 'wand'], healer: ['cloth', 'restoration'], grimoire: ['cloth', 'grimoire'], spirit_blades: ['cloth', 'spirit_blades'] };
  function gearAt(L, role) {
    const [cls] = LINE[role], start = P.kitFor(1, ['tank', 'melee_dps', 'ranger', 'skirmisher', 'mage', 'healer'].includes(role) ? role : 'melee_dps'), out = {};
    const want = LINE[role][1];
    const best = (ok) => Object.entries(P.ITEMS).filter(([, it]) => ok(it) && (it.reqLv || 0) <= L && Object.keys(it).every((k) => !plainKeys.has(k))).sort((a, b) => (b[1].iL || 0) - (a[1].iL || 0) || (a[0] < b[0] ? -1 : 1)).map(([id]) => id)[0];
    const line = (id) => disciplineOf(wornRoleKey({ weapon: id, ...(want === 'shield' || want === 'javelin' ? { shield: 'bronze_rimmed_shield' } : want === 'wand' ? { shield: 'apprentice_primer' } : {}) }, P.ITEMS));
    const mine = line(start.weapon);
    out.weapon = Object.entries(P.ITEMS).filter(([id, it]) => it.slot === 'weapon' && (it.reqLv || 0) <= L && Object.keys(it).every((k) => !plainKeys.has(k)) && line(id) === (['hatchets', 'scythe', 'fists', 'crossbow', 'grimoire', 'spirit_blades'].includes(role) ? (role === 'hatchets' ? 'dual_axe' : role) : mine)).sort((a, b) => (b[1].iL || 0) - (a[1].iL || 0) || (a[0] < b[0] ? -1 : 1)).map(([id]) => id)[0];
    for (const slot of ['helmet', 'body', 'pants', 'boots', 'gloves', 'belt']) { const id = best((it) => it.slot === slot && it.armourClass === cls); if (id) out[slot] = id; }
    if (['shield', 'javelin'].includes(want)) out.shield = best((it) => it.slot === 'shield' && it.offhand === 'shield');
    if (['wand', 'grimoire'].includes(want)) out.shield = best((it) => it.slot === 'shield' && it.offhand === 'spellbook');
    if (want === 'bow') out.ammo = 'bronze_arrows';
    if (want === 'crossbow') out.ammo = 'bronze_bolts';
    return out;
  }
  /* THE FOUR PLACES A HERO FIGHTS. A called boss gets a longer life here, so its fight has enough blows to read; nothing else about it changes. */
  const G = await import(new URL('src/data/hunt-grounds.js', pathToFileURL(root + '/')).href);
  const long = Object.fromEntries(Object.entries(P.MONSTERS).map(([id, m]) => [id, Object.values(G.CALLED_GROUNDS).some((g) => g.pockets[0].spawns.some((x) => x.monster === id)) ? { ...m, hp: m.hp * 40 } : m]));
  const PLACES = {
    ground: (hunt = 'coppercap_warrens') => ({ hunt, base: {} }),
    tower: (floor = 20) => ({ hunt: 'the_burning_tower', base: { plan: undefined, ground: G.TOWER_GROUNDS.the_burning_tower, sessionMode: 'tower', tower: { floor } } }),
    catacomb: (floor = 4, wing = 'bone') => ({ hunt: 'unmarked_' + wing + '_wing', base: { plan: undefined, ground: G.TOWER_GROUNDS['unmarked_' + wing + '_wing'], sessionMode: 'catacomb', tower: { floor } } }),
    boss: (from = 'coppercap_warrens') => ({ hunt: from + '_called', base: { plan: undefined, ground: G.CALLED_GROUNDS[from + '_called'], monsters: long, leaveTogether: true } }),
  };
  return { ...P, paired, rates, seatOpts, PLACES, GROUNDS: G, gearAt };
}
