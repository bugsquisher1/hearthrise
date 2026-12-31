// tools/real-parties/front-seat.mjs — A REAL PARTY WITH ITS FRONT HEROES, AND THE SAME PARTY WITH NOBODY IN FRONT (tests/lineup-v4.mjs V4-3).
//
//   frontSeat(root, { ground: Level }, { seeds, hours, jobs, frontlessUp })   { ground: { party, front, nofront } }, Level XP an hour for the party
//
// Three of parties.json's parties have a healer, a ranged damage hero and somebody in front at once and stand near a ground's Level: P3, P4 and P5
// (FROM). Each ground gets the nearest, set to the ground's reference Level: the same weapons, Talents, bars, rarities and Traits, and from Level 50
// the gear, food, runes and arrows of that Level (raised). "Nobody in front" is that party with every front hero swapped for a copy of its own
// ranged damage hero, gear and all. Both play tools/real-parties/run.mjs on Bold at Depth 25, on the same seeds.
import { execFile } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ITEMS } from '../../src/data/items.js';
import { charXpForLevel } from '../../src/core/xp.js';

const HERE = dirname(fileURLToPath(import.meta.url));
/* [the party, the lowest ground Level it is read at] */
const FROM = [['P5', 40], ['P4', 26], ['P3', 0]];

const LADDER = /^(bronze|iron|steel|mithril|rune|ember|apprentice|adept|scholar|warlock|sorcerer|archmage|leather|studded|boarhide|snakeskin|wyvernhide|dragonhide|oak|willow|maple|yew|runewood)_/;
const CUT = /_(fine|fitted|reinforced|true|heavy)$/;
const HELD = ['crossbow', 'grimoire', 'wand', 'staff', 'warhammer', 'hatchets', 'sword', 'javelin', 'scythe', 'spellbook', 'codex', 'bow', 'shield'];
const heldOf = (id) => HELD.find((h) => id.includes(h));
const SHIELDS = { 60: 'mithril_faced_shield', 80: 'runebound_shield', 100: 'ember_tower_shield' }, BOOKS = { 60: 'maple_spellbook', 80: 'yew_spellbook', 100: 'runewood_codex' };
const JEWELRY = {
  ring: { 60: 'seam_jasper_band', 80: 'ruby_signet', 100: 'ember_ring' }, earrings: { 60: 'wraithglass_drops', 80: 'rubyfire_studs', 100: 'ember_earrings' },
  necklace: { 60: 'warlords_torc', 80: 'warlords_torc', 100: 'ember_necklace' }, cape: { 60: 'warband_bulwark', 80: 'shadowsilk_cape', 100: 'archmage_cloak' },
};
const gearLevelAt = (L) => (L >= 95 ? 100 : L >= 75 ? 80 : L >= 55 ? 60 : 40);

/** The piece of Item Level `iL` a hero wearing `id` would wear: the same kind, class and cut. Pure. */
function pieceAt(id, iL) {
  const now = ITEMS[id];
  if (!now || now.slot === 'ammo' || (now.iL || 0) >= iL) return id;
  if (JEWELRY[now.slot]) return JEWELRY[now.slot][iL] || id;
  const cut = (CUT.exec(id) || [''])[0];
  if (now.slot === 'shield') { const base = (/spellbook|codex|primer/.test(id) ? BOOKS : SHIELDS)[iL]; return ITEMS[base + cut] ? base + cut : base; }
  const like = Object.keys(ITEMS).filter((x) => LADDER.test(x) && ITEMS[x].slot === now.slot && !ITEMS[x].signature && Math.floor((ITEMS[x].iL || 0) / 20) * 20 === iL
    && (now.slot === 'weapon' ? heldOf(x) === heldOf(id) : ITEMS[x].armourClass === now.armourClass));
  const plain = like.find((x) => !CUT.test(x) && !/_masterwork/.test(x));
  if (!plain) throw new Error(`front-seat: no Item Level ${iL} piece for ${id}`);
  return like.includes(plain + cut) ? plain + cut : plain;
}

/** `party` on `ground` with every hero at Level `L`. Pure. */
export function raised(party, ground, L) {
  const p = structuredClone(party);
  Object.assign(p, { hunt: ground, levels: p.levels.map(() => L) });
  p.read.instance.hunt = ground;
  for (const m of p.read.members) {
    const s = m.state, xp = charXpForLevel(L), k = xp / s.state.level_xp, bar = m.session.bar;
    Object.assign(m, { live_xp: [] });
    m.session.hunt = ground;
    s.state.level_xp = Math.round(xp);
    for (const v of Object.values(s.skills)) v.xp = Math.round(v.xp * k);
    if (L < 50) continue;
    for (const slot of Object.keys(s.equipment)) s.equipment[slot] = pieceAt(s.equipment[slot], gearLevelAt(L));
    const eaten = new Set();
    m.session.bar = bar.map((b) => {
      if (!b || !b.action) return b;
      const a = b.action;
      if (a.store && L >= 60) a.store = `plain_${L >= 90 ? 'graven' : 'carved'}_` + a.store.replace(/^plain_((chalked|scored|etched|carved|graven)_)?/, '');
      if (a.type === 'attack_with_item') a.id = (L >= 90 ? 'dawnpoint' : L >= 70 ? 'emberhead' : 'rune') + (/bolts/.test(a.id) ? '_bolts' : '_arrows');
      if (a.type !== 'consume') return b;
      a.id = /juice|tea|cider|cordial/.test(a.id) ? 'thin_emberfruit_cordial' : 'salted_shark';
      if (b.enabled === false) return b;
      if (eaten.has(a.id)) return null;
      eaten.add(a.id);
      return b;
    });
    for (const w of Object.values(s.talents.weapons)) Object.assign(w, { follow: Object.entries(w.steps).sort((x, y) => y[1] - x[1])[0][0], auto: true });
    s.talents.auto = true;
    const perks = p.perks[m.user + ':' + m.slot];
    if (perks && L >= 80) perks.temperSteps = Object.fromEntries(Object.keys(s.equipment).map((x) => [x, Math.max(1, (perks.temperSteps || {})[x] || 0)]));
  }
  return p;
}

const weaponOf = (m) => m.state.equipment.weapon;
const inFront = (m) => /sword|warhammer|hatchets|scythe|javelin|spirit_blades/.test(weaponOf(m)), ranged = (m) => /wand|grimoire|bow/.test(weaponOf(m));

/** `party` with every front hero swapped for a copy of its own ranged damage hero, on the front hero's place in the party. Pure. */
export function withoutFront(party) {
  const p = structuredClone(party), ms = p.read.members, from = ms.findLast(ranged), key = (m) => m.user + ':' + m.slot;
  if (!from || !ms.some(inFront) || !ms.some((m) => /staff/.test(weaponOf(m)))) throw new Error(`front-seat: ${p.id} has no ranged damage hero, no healer or nobody in front`);
  const copy = structuredClone(from);
  ms.forEach((m, i) => {
    if (!inFront(m)) return;
    const c = structuredClone(copy);
    for (const k of ['seat', 'slot', 'user', 'leads', 'unit_id']) c[k] = m[k];
    c.session.id = m.session.id;
    if (p.perks[key(copy)]) p.perks[key(m)] = structuredClone(p.perks[key(copy)]);
    ms[i] = c;
  });
  return p;
}

/** Both parties on each ground of `levels`. `frontlessUp`: Levels the party with nobody in front stands over the other (V4-3's proof). */
export async function frontSeat(root, levels, { seeds = 3, hours = 2, jobs = 1, frontlessUp = 0 } = {}) {
  const real = JSON.parse(readFileSync(join(HERE, 'parties.json'), 'utf8')), rows = [], out = {};
  for (const [g, L] of Object.entries(levels)) {
    const id = FROM.find(([, low]) => L >= low)[0], party = real.find((p) => p.id === id);
    out[g] = { party: `${id} at Level ${L}` };
    rows.push({ ...raised(party, g, L), id: g + '/front' }, { ...withoutFront(raised(party, g, L + frontlessUp)), id: g + '/nofront' });
  }
  const dir = mkdtempSync(join(tmpdir(), 'hr-front-seat-'));
  try {
    writeFileSync(join(dir, 'parties.json'), JSON.stringify(rows));
    await new Promise((done, fail) => execFile(process.execPath, [join(HERE, 'run.mjs'), '--root', root, '--parties', join(dir, 'parties.json'), '--stance', 'bold', '--hold',
      '--hours', String(hours), '--seeds', String(seeds), '--jobs', String(jobs), '--out', join(dir, 'out.json')], { maxBuffer: 1 << 26 }, (e, so, se) => (e ? fail(new Error('front-seat: ' + (se || e.message).slice(-1500))) : done())));
    const got = JSON.parse(readFileSync(join(dir, 'out.json'), 'utf8'));
    for (const [key, runs] of Object.entries(got.all || got)) {
      const m = /^(\S+)\/(front|nofront) /.exec(key);
      if (m) out[m[1]][m[2]] = runs.reduce((s, r) => s + r.levelXp, 0) / runs.length;
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
  return out;
}
