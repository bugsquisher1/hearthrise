// tests/hunt-core/signature-moves.mjs — THE CHAIN SCYTHE'S, THE JAVELIN'S AND THE GRIMOIRE'S SIGNATURES IN THE FIGHT (#56 to #62: src/core/hunt/signature-moves.js,
// reactions.js `answer`, react-queue.js `mine` and `while`). Run by run-all.mjs.
//
//   swing-follows    Hobb's Come-Along: a Full Circle strikes what Reap pulled 0.4 s after it, takes no mana, no rune and no lane, starts no cooldown of its own and
//                    waits for none; a bar with Harvest Ring swings that, an empty one Full Circle; its hit alone, no status and no cooldown cut; spends no raised next cast; never a move not unlocked; once a Reap; another move, or no Signature, sends nothing
//   sower-readies    Sower's Regret: a monster the wearer pulled that falls bursts on every enemy beside it and readies Reap, whoever felled it; not one never pulled, one another hero pulled, or
//                    one that fell after the mark ran out; without it a pull is remembered six seconds, as ever
//   answered         The Gatekeeper's Answer: each hit taken in Shield Brace or Hold Ground throws one back, at a distance and beside the hero, for its share of a plain
//                    attack; without the stance, through a wall, or for a hero with no Signature, nothing
//   spitted          The Old Splinter: Impale strikes all five in a line, bleeding each, Barbed Spear the same with its barb; nothing off the line; three without the
//                    Signature; the bar counts the long line
//   kin              Next of Kin: Slow Rot and Kindling Page hit and curse the nearest other enemy too, one without the curse first, none past five tiles; no other page
//   long-list        The Hag's Long List: Last Page lands on every enemy the wearer cursed, not on one another hero cursed or a clean one
//   both-paths       the real settle in one three-minute window (the browser closed) and in 0.7-second ones (viewed, its world stored and read back inside every wait) plays one
//                    hunt with each of the six, and each does what it says
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { suiteH4, oneHero, supplySession } from './fixtures/h4.js';
import { hero } from './fixtures/h1.js';
import { sourceQuery } from '../../tools/lib/version-stamp.mjs';

const of = (M, p) => import(pathToFileURL(join(M.root, p)).href + sourceQuery(M.root));
const BIG = Object.freeze({ hp: 50000, maxHp: 50000 });
const KINDS = Object.freeze({ swarm: { role: 'swarm', xp: 10 }, boss: { role: 'swarm', boss: true } });
const holds = (u, id, src) => (u.statuses || []).some((st) => st.s === id && st.left > 0 && (src === undefined || st.src === src));
const lost = (m) => m.maxHp - m.hp;
const slot = (id) => ({ action: { type: 'ability', id }, conditions: [], join: 'and' });
/* a hero at (12, 3) that wears `id`, facing `mons`, its rolls the highest they can be; x.cast(move, i) lands one on monster i, x.run(ms) lets the time pass */
const worn = async (M, id, mons, over, range, bar) => {
  const SR = await of(M, 'src/core/hunt/signature-rules.js'), RX = await of(M, 'src/core/hunt/reactions.js'), TR = await of(M, 'src/core/hunt/talent-rows.js');
  const x = oneHero(M, { maxHit: 1000, hp: 5000, maxHp: 5000, ...over }, { range: range || 1, hs: supplySession(M, { runes: true }), bar: bar || [] }, mons.map((m) => ({ ...BIG, kind: 'swarm', ...m })));
  x.inst.monsters = KINDS;
  x.sc.rng = { int: (lo, hi) => hi, chance: () => true };
  if (id) SR.syncSignature(x.h, { wornSignature: id });
  x.mons = x.w.units.filter((u) => u.side === 'mon');
  x.settle = () => { x.inst.atMs = x.sc.atMs; RX.drainReactions(x.inst, x.sc); };
  x.cast = (move, i = 0) => {
    const n = x.sc.events.length;
    x.h.mana = x.h.maxMana; x.inst.atMs = x.sc.atMs;
    M.abilities.fire(x.inst, x.h, { row: TR.shapeNow(x.h, TR.rowFor(x.h, move), x.sc.atMs), target: x.mons[i], lines: [] }, x.sc);
    x.settle();
    return x.sc.events.slice(n);
  };
  x.run = (ms) => { const n = x.sc.events.length; for (let t = 0; t < ms; t += 100) { x.sc.atMs += 100; x.inst.atMs = x.sc.atMs; M.status.tickStatuses(x.inst, x.sc); M.abilities.castAbilities(x.inst, x.sc); x.settle(); } return x.sc.events.slice(n); };
  x.struck = (by, m, dmg) => { x.inst.atMs = x.sc.atMs; const n = x.sc.events.length; M.damage.landHit(x.inst, x.sc, by, m, dmg, null, { id: 'basic', exact: true }); x.settle(); return x.sc.events.slice(n); };
  return x;
};
const casts = (ev, id) => ev.filter((e) => e.type === 'cast' && (!id || e.ability === id));
const SCYTHE = Object.freeze({ role: 'melee_dps' }), JAVELIN = Object.freeze({ role: 'skirmisher' }), PAGES = Object.freeze({ role: 'mage' });

const cases = {
  'swing-follows': async (M) => {
    const pack = [{ x: 16, y: 3 }, { x: 16, y: 4 }];
    const x = await worn(M, 'hobbs_come_along', pack, SCYTHE);
    if (casts(x.cast('reap')).length !== 1) return 'the swing came with the Reap, before the pull is seen';
    const was = x.mons.map(lost), lanes = JSON.stringify(x.h.lanes);
    x.h.mana = 40; x.h.maxMana = 40; x.h.regenPm = 1;
    if (casts(x.run(300)).length) return 'it swings before 0.4 s';
    const ev = x.run(100), c = casts(ev, 'full_circle');
    if (c.length !== 1) return c.length + ' Full Circles 0.4 s after the Reap';
    if (x.mons.some((m, i) => lost(m) <= was[i])) return 'the swing missed one it had pulled in';
    const own = await worn(M, null, pack, SCYTHE); own.cast('reap'); own.run(400); const had = own.mons.map(lost); own.cast('full_circle');
    const part = x.mons.map((m, i) => (lost(m) - was[i]) / (lost(own.mons[i]) - had[i]));
    /* (with no rune picked on the bar it strikes as on the Shop's Plain one, three quarters of a crafted rune's) */
    if (part.some((n) => Math.abs(n - 0.75) > 0.02)) return 'the swing hits for ' + part + ' of a Full Circle on a crafted rune, want 0.75';
    if (x.mons.some((m) => holds(m, 'bleed'))) return 'the free swing inflicts Bleed';
    if (c[0].mana !== 0 || c[0].gold !== 0 || x.h.mana < 40) return 'the swing cost ' + c[0].mana + ' mana and ' + c[0].gold + ' gold';
    const paid = x.inst.heroes[1].hs.purse;
    if (paid !== 100000 || c[0].supply) return 'the free swing spent a rune: ' + (c[0].supply || paid);
    if (x.h.cds.full_circle !== undefined || JSON.stringify(x.h.lanes) !== lanes) return 'the swing started a cooldown';
    if (casts(x.run(2000)).length) return 'it swings again';
    x.h.cds = { full_circle: x.sc.atMs + 8000 }; x.mons.forEach((m, i) => { m.x = pack[i].x; m.y = pack[i].y; }); x.inst.world.units = x.inst.world.units.slice();
    x.cast('reap'); if (casts(x.run(400), 'full_circle').length !== 1) return 'it waits for Full Circle\'s own cooldown';
    const h = await worn(M, 'hobbs_come_along', pack, SCYTHE, 1, [slot('harvest_ring')]);
    h.h.cds = { harvest_ring: 60000 }; h.cast('reap'); const reap = h.h.cds.reap;
    if (casts(h.run(400), 'harvest_ring').length !== 1) return 'with Harvest Ring on the bar it swings ' + casts(h.sc.events).map((e) => e.ability);
    if (h.h.cds.reap !== reap) return 'the free swing cuts Reap\'s own cooldown';
    /* (a raised next cast is the hero's own to spend. No status raises a scythe's swing today, so the rule is read on one that raises another move) */
    for (const [extra, left] of [[true, 1], [false, 0]]) {
      const g = await worn(M, 'hobbs_come_along', pack, SCYTHE);
      M.status.applyStatus(g.inst, g.h, M.status.statusRow('grand_slam'), { u: g.h.id, maxHit: 1000, runeTier: 1 }, g.sc);
      g.h.mana = g.h.maxMana; M.abilities.fire(g.inst, g.h, { row: (await of(M, 'src/data/abilities.js')).ABILITIES.crack_plate, target: g.mons[0], lines: [], ...(extra ? { free: true, extra: true } : {}) }, g.sc);
      if (+holds(g.h, 'grand_slam') !== left) return (extra ? 'a free cast spends' : 'CONTROL: a cast keeps') + ' the raised next cast';
    }
    /* (and it is a move the hero has unlocked: Harvest Ring from Level 35, or Full Circle in its place, open at Level 1 since the Mill Cellar teaches it) */
    const XP = await of(M, 'src/core/xp.js');
    for (const [lv, want] of [[35, 'harvest_ring'], [34, 'full_circle'], [1, 'full_circle']]) {
      const l = await worn(M, 'hobbs_come_along', pack, SCYTHE, 1, [slot('harvest_ring')]);
      l.h.cds = { harvest_ring: 60000 }; l.inst.heroes[l.h.id].skills = { melee: XP.skillXpForLevel('melee', lv) }; l.cast('reap');
      const sent = casts(l.run(400)).map((e) => e.ability);
      if (sent.length !== 1 || sent[0] !== want) return 'at Level ' + lv + ' the Reap sends ' + (sent.join() || 'nothing');
    }
    for (const [why, id, move] of [['a Long Cut', 'hobbs_come_along', 'long_cut'], ['no Signature', null, 'reap'], ['another Signature', 'sowers_regret', 'reap']]) {
      const y = await worn(M, id, [...pack, { x: 13, y: 3 }], SCYTHE); y.cast(move); if (casts(y.run(1000)).length) return why + ' sends a swing';
    }
    return null;
  },
  'sower-readies': async (M) => {
    const kept = (await of(M, 'src/data/signatures.js')).SIGNATURES.sowers_regret.keeps.ms;
    const pack = [{ x: 16, y: 3 }, { x: 16, y: 4 }, { x: 13, y: 3 }];
    const go = async (then, over) => { const x = await worn(M, 'sowers_regret', pack, SCYTHE); x.cast('reap'); const mate = hero(M, 2, 11, 3, { ...BIG, role: 'ranger', maxHit: 10 }); x.w.units.push(mate); x.inst.reactors = undefined; then(x, mate); return x.h.cds.reap > x.sc.atMs ? 'cooling' : 'ready'; };
    if (await go(() => {}) !== 'cooling') return 'Reap is ready with nobody dead';
    if (await go((x) => x.struck(x.h, x.mons[0], 60000)) !== 'ready') return 'its own kill leaves Reap cooling';
    if (await go((x, mate) => x.struck(mate, x.mons[0], 60000)) !== 'ready') return 'a mate\'s kill leaves Reap cooling';
    if (await go((x) => x.struck(x.h, x.mons[2], 60000)) !== 'cooling') return 'one it never pulled readied Reap';
    if (await go((x) => { x.run(9000); x.struck(x.h, x.mons[0], 60000); }) !== 'ready') return 'one that fell nine seconds after the pull left Reap cooling';
    const late = await go((x) => { x.h.cds.reap = 99000; x.run(kept); x.struck(x.h, x.mons[0], 60000); });
    if (late !== 'cooling') return 'one that fell after the mark ran out readied Reap';
    const { SIGNATURES } = await of(M, 'src/data/signatures.js'), pm = SIGNATURES.sowers_regret.reacts.find((r) => r.do === 'burst').pm;
    for (const [why, i, want] of [['a pulled one', 0, Math.floor((BIG.maxHp * pm) / 1000)], ['one it never pulled', 2, 0]]) {
      const b = await worn(M, 'sowers_regret', [...pack, { x: 19, y: 9 }], SCYTHE); b.cast('reap');
      const beside = b.mons.filter((m, j) => j !== i && Math.max(Math.abs(m.x - b.mons[i].x), Math.abs(m.y - b.mons[i].y)) <= 1), was = b.mons.map(lost), ev = b.struck(b.h, b.mons[i], 60000), hit = ev.filter((e) => e.type === 'dmg' && e.ability === 'burst');
      if (!beside.length) return 'CONTROL: nothing stands beside ' + why;
      if (want ? hit.length !== beside.length || beside.some((m) => lost(m) - was[b.mons.indexOf(m)] !== want) : hit.length) return why + ' burst on ' + hit.length + ' of ' + beside.length + ', ' + beside.map((m) => lost(m) - was[b.mons.indexOf(m)]) + ', want ' + want;
      if (lost(b.mons[3])) return 'the burst reached one far off';
    }
    const plain = await worn(M, 'hobbs_come_along', pack, SCYTHE); plain.cast('reap'); plain.run(6000);
    if (holds(plain.mons[0], 'pulled')) return 'another Signature remembers a pull past six seconds';
    if (await go((x, mate) => { M.status.applyStatus(x.inst, x.mons[2], M.status.statusRow('pulled'), { u: mate.id, maxHit: 1, runeTier: 1 }, x.sc); x.struck(x.h, x.mons[2], 60000); }) !== 'cooling') return 'another hero\'s pull readied Reap';
    return null;
  },
  answered: async (M) => {
    const { SIGNATURES } = await of(M, 'src/data/signatures.js'), pm = SIGNATURES.gatekeepers_answer.reacts[0].pm;
    const pack = [{ x: 13, y: 3 }, { x: 17, y: 3 }], thrown = (ev) => ev.filter((e) => e.type === 'dmg' && e.ability === 'gatekeepers_answer');
    for (const stance of ['shield_brace', 'hold_ground']) {
      const x = await worn(M, 'gatekeepers_answer', pack, JAVELIN, 4); x.h.hp = 2000;
      if (thrown(x.struck(x.mons[0], x.h, 10)).length) return 'it answers without a stance';
      x.cast(stance);
      for (const m of x.mons) {
        const t = thrown(x.struck(m, x.h, 10));
        if (t.length !== 1 || t[0].t !== m.id || t[0].u !== x.h.id) return stance + ': a hit from ' + m.x + ',' + m.y + ' is answered ' + t.length + ' times';
        if (Math.abs(t[0].amount - (500 * pm) / 1000) > 1) return stance + ': the answer lands ' + t[0].amount + ', want ' + (500 * pm) / 1000;
        if (t[0].dot) return 'the answer is no throw on screen';
      }
      x.run(M.status.statusRow(stance === 'shield_brace' ? 'shield_braced' : 'ground_held').durationMs);
      if (thrown(x.struck(x.mons[0], x.h, 10)).length) return stance + ': it answers after the stance ended';
    }
    const n = await worn(M, null, pack, JAVELIN, 4); n.h.hp = 2000; n.cast('shield_brace');
    if (thrown(n.struck(n.mons[0], n.h, 10)).length) return 'a hero without it answers';
    /* (a wall between them: every tile of the row between is shut) */
    const w = await worn(M, 'gatekeepers_answer', [{ x: 17, y: 3 }], JAVELIN, 4), LOS = await of(M, 'src/core/hunt/grid.js'); w.h.hp = 2000; w.cast('shield_brace');
    const { grid } = w.inst; let far = null;
    for (let y = 0; y < grid.h && !far; y++) for (let x = 0; x < grid.w && !far; x++) if (LOS.walkable(grid, x, y) && !LOS.los(grid, w.h, { x, y })) far = { x, y };
    if (!far) return 'CONTROL: the fixture ground has no wall to stand behind';
    Object.assign(w.mons[0], far);
    if (thrown(w.struck(w.mons[0], w.h, 10)).length) return 'it throws through a wall';
    return null;
  },
  spitted: async (M) => {
    const row = [13, 14, 15, 16, 17].map((x) => ({ x, y: 3 })), pack = [...row, { x: 18, y: 3 }, { x: 13, y: 4 }];
    for (const [move, status] of [['impale', 'bleed'], ['barbed_spear', 'spear_barb']]) {
      const x = await worn(M, 'old_splinter', pack, JAVELIN, 4), ev = x.cast(move);
      if (x.mons.map((m) => +(lost(m) > 0)).join('') !== '1111100') return move + ' strikes ' + x.mons.map((m) => +(lost(m) > 0)).join('');
      if (x.mons.map((m) => +holds(m, status)).join('') !== '1111100') return move + ' lays its ' + status + ' on ' + x.mons.map((m) => +holds(m, status)).join('');
      if (!casts(ev)[0].how) return 'the cast does not say it flies on';
      const p = await worn(M, null, pack, JAVELIN, 4); p.cast(move);
      if (p.mons.filter((m) => lost(m) > 0).length !== (move === 'impale' ? 3 : 1)) return 'without the Signature ' + move + ' strikes ' + p.mons.filter((m) => lost(m) > 0).length;
    }
    const b = await worn(M, 'old_splinter', pack, JAVELIN, 4, [{ action: { type: 'ability', id: 'impale' }, conditions: [{ metric: 'enemies_in_aoe', op: 'gte', value: 5 }], join: 'and' }]);
    const pick = M.abilities.firstUsable(b.inst, b.h, b.sc);
    return pick && pick.row.id === 'impale' ? null : 'the bar does not count the five in line';
  },
  kin: async (M) => {
    const pack = [{ x: 16, y: 3 }, { x: 17, y: 3 }, { x: 18, y: 3 }, { x: 13, y: 8 }], cursed = (x, id) => x.mons.map((m) => +holds(m, id)).join('');
    for (const id of ['slow_rot', 'kindling_page']) {
      const x = await worn(M, 'next_of_kin', pack, PAGES, 7), ev = x.cast(id);
      if (cursed(x, id) !== '1100') return id + ' curses ' + cursed(x, id);
      if (!(lost(x.mons[1]) > 0) || lost(x.mons[1]) !== lost(x.mons[0])) return id + ' hits the second for ' + lost(x.mons[1]) + ', the first ' + lost(x.mons[0]);
      if (!ev.some((e) => e.type === 'status_on' && e.t === x.mons[1].id && e.from === x.mons[0].id)) return 'the second curse does not say where it came from';
      x.cast(id); if (cursed(x, id) !== '1110') return 'cast again, ' + id + ' curses ' + cursed(x, id);
    }
    const far = await worn(M, 'next_of_kin', [pack[0], { x: 22, y: 3 }], PAGES, 7); far.cast('slow_rot');
    if (cursed(far, 'slow_rot') !== '10') return 'it reaches six tiles';
    const l = await worn(M, 'next_of_kin', pack, PAGES, 7); l.cast('last_page');
    if (cursed(l, 'last_page') !== '1000') return 'Last Page is shared as well';
    const n = await worn(M, null, pack, PAGES, 7); n.cast('slow_rot');
    return cursed(n, 'slow_rot') === '1000' ? null : 'without the Signature Slow Rot curses ' + cursed(n, 'slow_rot');
  },
  'long-list': async (M) => {
    const pack = [{ x: 16, y: 3 }, { x: 17, y: 3 }, { x: 18, y: 3 }, { x: 16, y: 5 }, { x: 13, y: 8 }], x = await worn(M, 'hags_long_list', pack, PAGES, 7);
    x.cast('slow_rot', 1); x.cast('kindling_page', 2);
    M.status.applyStatus(x.inst, x.mons[3], M.status.statusRow('slow_rot'), { u: 2, maxHit: 10, runeTier: 1 }, x.sc);
    x.cast('last_page');
    const on = x.mons.map((m) => +holds(m, 'last_page')).join('');
    if (on !== '11100') return 'Last Page is on ' + on;
    const n = await worn(M, null, pack, PAGES, 7); n.cast('slow_rot', 1); n.cast('last_page');
    return n.mons.map((m) => +holds(m, 'last_page')).join('') === '10000' ? null : 'without the Signature it lands on more than one';
  },
  'both-paths': async (M) => {
    const { loadPlay } = await import(pathToFileURL(join(M.root, 'tests/hunt-core/fixtures/play-ground.mjs')).href);
    const P = await loadPlay(M.root), ground = 'muster_barrows', SPAN = 180000;
    const seats = {
      hobbs_come_along: ['melee_dps', 'mithril_scythe', ['reap', 'long_cut']], sowers_regret: ['melee_dps', 'mithril_scythe', ['reap', 'long_cut']],
      gatekeepers_answer: ['skirmisher', 'mithril_javelin', ['shield_brace', 'impale']], old_splinter: ['skirmisher', 'mithril_javelin', ['impale']],
      next_of_kin: ['mage', 'maple_grimoire', ['slow_rot', 'ink_lash']], hags_long_list: ['mage', 'maple_grimoire', ['last_page', 'slow_rot', 'turn_the_page']],
      the_fourth_blade: ['melee_dps', 'mithril_spirit_blades', ['there_and_back', 'called_home']], lantern_moths: ['melee_dps', 'mithril_spirit_blades', ['wide_orbit', 'called_home']],
    };
    const canon = (v) => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));
    for (const names of [['gatekeepers_answer', 'hobbs_come_along', 'next_of_kin'], ['old_splinter', 'sowers_regret', 'hags_long_list'], ['the_fourth_blade', 'lantern_moths']]) {
      const at = (i) => seats[names[i]], mine = (i) => i < names.length, go = (windowMs, bare) => {
        const ev = [];
        const r = P.run(ground, 62, names.map((n) => seats[n][0]).concat('healer'), { spanMs: SPAN, windowMs, secret: '-4611686018427387904',
          bag: () => Object.fromEntries(['fire', 'ice', 'water', 'rupture', 'earth', 'poison'].map((k) => ['chalked_' + k + '_rune', { loaded: 900 }])),
          equipment: (role, i, L) => ({ ...P.kitFor(L, role), ...(mine(i) ? { weapon: at(i)[1], ...(role === 'skirmisher' ? {} : { shield: null }) } : {}) }),
          signature: (role, i) => (mine(i) && !bare ? names[i] : null), bar: (role, i) => (mine(i) ? [...at(i)[2].map(slot), ...P.refBar(ground)] : P.refBar(ground)), onWindow: (out) => { ev.push(...(out.events || [])); } });
        return { r: canon({ t: r.totals, x: r.heroXp }), ev };
      };
      const shut = go(SPAN), seen = go(700), bare = go(SPAN, true);
      if (shut.r !== seen.r || canon(shut.ev) !== canon(seen.ev)) return names + ': settled at once and every 0.7 seconds it played two hunts';
      const uid = (i) => shut.ev.filter((e) => e.type === 'cast' && e.ability === at(i)[2][0]).map((e) => e.u)[0];
      const did = {
        hobbs_come_along: (ev) => casts(ev, 'full_circle').length, gatekeepers_answer: (ev) => ev.filter((e) => e.type === 'dmg' && e.ability === 'gatekeepers_answer').length,
        next_of_kin: (ev) => ev.filter((e) => e.type === 'status_on' && e.status === 'slow_rot' && e.from !== undefined).length,
        sowers_regret: (ev) => casts(ev, 'reap').filter((e, i, l) => i && e.atMs - l[i - 1].atMs < 11000).length, old_splinter: (ev) => casts(ev, 'impale').filter((e) => e.how === 'spit').length,
        the_fourth_blade: (ev) => ev.filter((e) => e.type === 'status_on' && e.status === 'echo').length, lantern_moths: (ev) => ev.filter((e) => e.type === 'dmg' && e.ability === 'lantern_moths').length,
        hags_long_list: (ev) => ev.filter((e) => e.type === 'status_on' && e.status === 'last_page' && e.from !== undefined).length,
      };
      for (const [k, n] of names.entries()) {
        if (uid(k) === undefined) return n + ': its hero never cast ' + at(k)[2][0];
        if (!(did[n](shut.ev) > 0)) return n + ': three minutes and it did nothing';
        if (did[n](bare.ev) > 0) return n + ': it happens without the Signature';
      }
    }
    return null;
  },
};

const SM = 'src/core/hunt/signature-moves.js', AB = 'src/core/hunt/abilities.js', RQ = 'src/core/hunt/react-queue.js', RX = 'src/core/hunt/reactions.js';
const mutants = [
  { name: 'the swing never comes', case: 'swing-follows', edits: [[AB, '    if (after) castExtra(inst, u, after.move, after.pm, sc);\n', '']] },
  { name: 'the swing starts its own cooldown', case: 'swing-follows', edits: [[AB, "  if (!pick.extra) u.cds = Object.assign({}, u.cds || {}, { [row.id]", "  u.cds = Object.assign({}, u.cds || {}, { [row.id]"]] },
  { name: 'the swing spends a rune', case: 'swing-follows', edits: [[AB, 'target: t, lines: [], version, mana: 0, train: 0', 'target: t, lines: suppliesFor(h, R.full_circle, { type: \'ability\', id: \'full_circle\', store: \'plain_rupture_rune\' }, null).lines, version, mana: 0, train: 0']] },
  { name: 'the swing hits at a fixed strength', case: 'swing-follows', edits: [[AB, ' * share) / 1000 / 1000)', ' * 600) / 1000 / 1000)']] },
  { name: 'the swing spends a raised next cast', case: 'swing-follows', edits: [[AB, '(pick.extra ? 0 : spendCastPm(u, row.id, sc))', 'spendCastPm(u, row.id, sc)']] },
  { name: 'a move not unlocked yet is sent', case: 'swing-follows', edits: [[AB, 'const open = (r) => !!r && !(r.unlock && h.skills && skillLevel(h, r) < r.unlock);', 'const open = (r) => !!r;']] },
  { name: 'every move sends the swing', case: 'swing-follows', edits: [[SM, "(x) => isMove(row.id, x.follows.of)", '() => true']] },
  { name: 'the free swing cuts Reap\'s cooldown', case: 'swing-follows', edits: [[AB, 'row: plainOf(row)', 'row']] },
  { name: 'a pull is forgotten after six seconds', case: 'sower-readies', edits: [['src/core/hunt/status.js', 'keptFor(by, row.id, lastsFor(by, row, row.durationMs))', 'lastsFor(by, row, row.durationMs)']] },
  { name: 'anybody\'s pull readies Reap', case: 'sower-readies', edits: [[RQ, 'st.src === u.id && ', '']] },
  { name: 'it answers with no stance up', case: 'answered', edits: [[RQ, 'row.while === undefined || row.while.some((id) => carries(u, id))', 'true']] },
  { name: 'the answer is a whole attack', case: 'answered', edits: [[RX, '{ id: row.id, mult: row.pm }', '{ id: row.id }']] },
  { name: 'Impale stops at three', case: 'spitted', edits: [[SM, ', maxHits: s.len', '']] },
  { name: 'the bar counts the short throw', case: 'spitted', edits: [['src/core/hunt/talent-rows.js', 'const row = skewered(u, own);', 'const row = own;']] },
  { name: 'the kin is never cursed', case: 'kin', edits: [[AB, 'try { afflict(o); } finally', 'try { } finally']] },
  { name: 'it curses the same one again', case: 'kin', edits: [[SM, 'near.find((m) => !holds(m, (s) => s.s === row.status)) || near[0]', 'near[0]']] },
  { name: 'the list takes another hero\'s curses', case: 'long-list', edits: [[SM, 's.src === u.id && ', '']] },
  { name: 'a save forgets the swing on its way', case: 'both-paths', also: ['supabase/functions/hr-accrue', 'tests/hunt-core/fixtures'],
    edits: [['src/core/hunt/world-state.js', "FIELDS[part].map(([name]) => obj[name]);", "FIELDS[part].map(([name]) => (name === 'cds' && obj.cds ? Object.fromEntries(Object.entries(obj.cds).filter(([k]) => k[0] !== '~')) : obj[name]));"]] },
];

await suiteH4('hunt-core/signature-moves', cases, mutants);
