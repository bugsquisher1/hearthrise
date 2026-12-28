// tools/real-parties/changes/spirit-blades.mjs — ONE HERO OF EACH PARTY TAKES UP SPIRIT BLADES (src/data/spirit-blades.js):
//   node tools/real-parties/run.mjs --stance bold --change tools/real-parties/changes/spirit-blades.mjs --against base.json
//
// The hero keeps what it has: the weapon's metal, make and rarity, its armor's too in cloth (what a hero of Magic would wear; SB_ARMOR=keep leaves it),
// its Level, its Talent steps in the same number, its food. Its best combat skill becomes its Magic: a hero that trained Magic for as long.
//   SB_SEAT  front (a hammer or axes; the default), wand, or ranged: whose place it takes. A party without one plays unchanged.
//   SB_AS    own, hammer, axe or scythe: the same hero, armor kept, on that weapon instead, with every ability of it on the bar. A real player's bar
//            often leaves half of them off, so blades are weighed against this one, not only against the bar the player has. The default is blades
//   SB_TREE  pinwheel, true_flight or near_at_hand (the default is each hero's first: pinwheel). SB_BIG=no leaves the Ultimate Ability off
const env = process.env, TREE = env.SB_TREE || 'pinwheel', BIG = env.SB_BIG !== 'no';
const TAKES = { front: ['hammer', 'axe', 'scythe'], wand: ['wand'], ranged: ['ranged', 'crossbow'] }[env.SB_SEAT || 'front'];
const CLOTH = { bronze: 'apprentice', leather: 'apprentice', iron: 'adept', studded: 'adept', steel: 'scholar', boarhide: 'scholar', banded: 'banded_robe' };
const SLOT = { platebody: 'body', platelegs: 'pants', helm: 'helmet', gauntlets: 'gloves' };
const PICKS = { pinwheel: ['long_spin', 'steady_hum'], true_flight: ['straight_line', 'first_flight'], near_at_hand: ['close_watch', 'kept_near'] };
const BIGS = { pinwheel: ['every_blade', 'wide_orbit'], true_flight: ['dead_center', 'there_and_back'], near_at_hand: ['one_for_each', 'burning_blades'] };
const TIERS = ['practice', 'iron', 'banded', 'steel', 'mithril', 'rune', 'ember', 'dawn', 'cobalt', 'wolfram'];
const seated = new Map();
let XP = null, CORE = null, ROADS = null;

const slot = (id, conditions = [], rune = null) => ({ id: 'r_' + id, join: 'and', conditions, action: { id, type: 'ability',
  ...rune } });
const runeOf = (kind, level) => ({ own: ['chalked', 'scored', 'etched', 'carved', 'graven'].map((t) => t + '_' + kind + '_rune'),
  store: 'plain_' + (level < 15 ? '' : level < 30 ? 'scored_' : 'etched_') + kind + '_rune', onEmpty: 'store' });
const is = (metric, op, value) => [{ metric, op, value }];

function bar(level, big) {
  const has = (n) => level >= n, [move, off] = big || [];
  return [
    has(10) && slot('crossed_blades', is('target_winding_up', 'eq', true)),
    move && slot(move, move === 'every_blade' ? is('enemies_in_range', 'gte', 3) : is('in_fight', 'eq', true)),
    has(60) ? slot('closed_circle', is('self_hp_pct', 'lt', 60)) : slot('called_home', is('blades_away', 'gte', 2)),
    has(50) ? slot('three_ways', is('enemies_in_range', 'gte', 2)) : has(5) && slot('wide_orbit', is('enemies_in_range', 'gte', 3)),
    slot('burning_blades', [], runeOf('fire', level)),
    slot('there_and_back', is('blades_home', 'gte', 2)),
  ].filter(Boolean).filter((s) => s.action.id !== off);
}

/* THE SAME HERO ON ANOTHER WEAPON, its bar full: each ability of the weapon the hero's Level has, the later of a pair, on its own first condition. */
const cutOf = (id) => (/_(fine|fitted|reinforced|heavy|true)$/.exec(id) || [''])[0];
/* the plain weapon of a kind in `words` at `id`'s item Level or the nearest tier under it, in the same cut where it has one: no weapon is weighed in a better metal */
function sameTier(id, words, ITEMS) {
  const cut = cutOf(id), iL = (ITEMS[cut ? id.slice(0, -cut.length) : id] || ITEMS[id]).iL;
  const [best] = TIERS.flatMap((t) => words.map((w) => t + '_' + w)).filter((x) => ITEMS[x] && ITEMS[x].iL <= iL).sort((a, b) => ITEMS[b].iL - ITEMS[a].iL);
  return ITEMS[best + cut] ? best + cut : best;
}
const ARMS = { hammer: ['club', 'warhammer', 'siege'], axe: ['dual_axe', 'hatchets', 'bloodletting'], scythe: ['scythe', 'scythe', 'harvest'] };
const FIRST = ['rune', 'area', 'control', 'primary', 'recovery'];
function rival(m, as, ITEMS) {
  const from = m._weaponType, [d, word, tree] = ARMS[as];
  if (as !== from) {
    m.equipment = { ...m.equipment, weapon: sameTier(m.equipment.weapon, as === 'hammer' ? [word, 'club'] : [word], ITEMS) }; m._weaponType = as;
    /* its Talents in the same number over the new weapon's trees, the first choice of each: what Spirit Blades are given */
    const n = Object.values(((m._roads || {}).weapons || {})[ARMS[from][0]]?.steps || {}).sort((a, b) => b - a), steps = {}, picks = {};
    [...ROADS.roadsOf(d)].sort((a, b) => (b.id === tree) - (a.id === tree)).slice(0, n.length).forEach((r, i) => {
      steps[r.id] = n[i];
      if (n[i] >= 4) picks[r.id + '.c1'] = r.c1[0].id;
      if (n[i] >= 8) picks[r.id + '.c2'] = r.c2[0].id;
    });
    m._roads = { ...m._roads, weapons: { [d]: { both: [], bonus: {}, picks, steps } } };
  }
  const steps = m._roads?.weapons?.[d]?.steps || {}, level = XP.levelOf(m.skills, 'melee'), own = m._bar || [];
  let rows = Object.values(CORE.ABILITIES).filter((a) => a.active && !a.universal && a.disciplines.includes(d) && (a.unlock || 1) <= level && (!a.tree || steps[a.tree] >= 8));
  rows = rows.filter((a) => !rows.some((b) => b.pair === a.id)).sort((a, b) => !!b.tree - !!a.tree || FIRST.indexOf(a.type) - FIRST.indexOf(b.type));
  m._bar = [...rows.map((a) => ({ id: 'r_' + a.id, join: 'and', conditions: CORE.suggestedConditions({ type: 'ability', id: a.id }),
    action: { id: a.id, type: 'ability', ...(a.rune ? runeOf(a.rune.split('_')[1], level) : {}) } })), ...own.filter((s) => s && s.action.type === 'consume')];
}

export default {
  async setup({ load }) { XP = await load('src/core/xp.js'); ROADS = await load('src/data/roads.js'); CORE = { ...await load('src/data/abilities.js'), ...await load('src/core/hunt/conditions.js') }; },
  member(m, { ITEMS, seat, party }) {
    if (seat === 0) seated.delete(party.id);
    if (seated.has(party.id) || !TAKES.includes(m._weaponType)) return;
    seated.set(party.id, seat);
    if (env.SB_AS) return void rival(m, env.SB_AS === 'own' ? m._weaponType : env.SB_AS, ITEMS);
    const e = { ...m.equipment };
    e.weapon = sameTier(e.weapon, ['spirit_blades'], ITEMS);
    delete e.shield; delete e.ammo;
    if (env.SB_ARMOR !== 'keep') for (const s of Object.keys(e)) {
      const w = e[s].replace('banded_leather_', 'banded_').split('_'), c = CLOTH[w[0]];
      const to = c && [c, SLOT[w[1]] || w[1], ...w.slice(2)].join('_');
      if (to && ITEMS[to]) e[s] = to;
    }
    m.equipment = e; m._weaponType = 'spirit_blades';
    /* a Bow's own Distance with Chase off would stand it out of reach for the whole hunt: a player taking up a close weapon sets them again */
    m._options = { ...m._options }; delete m._options.distance; delete m._options.chase;
    m.skills = { ...m.skills, magic: Math.max(m.skills.melee || 0, m.skills.ranged || 0, m.skills.magic || 0), melee: 0, ranged: 0 };
    const was = Object.values((m._roads && m._roads.weapons) || {}).map((r) => r.steps).sort((a, b) => sum(b) - sum(a))[0] || {};
    const n = Object.values(was).sort((a, b) => b - a), others = Object.keys(PICKS).filter((t) => t !== TREE);
    const steps = Object.fromEntries([[TREE, n[0] || 0], [others[0], n[1] || 0], [others[1], n[2] || 0]].filter(([, k]) => k));
    const picks = {}; for (const [t, k] of Object.entries(steps)) { if (k >= 4) picks[t + '.c1'] = PICKS[t][0]; if (k >= 8) picks[t + '.c2'] = PICKS[t][1]; }
    m._roads = { ...m._roads, weapons: { spirit_blades: { both: [], bonus: {}, picks, steps } } };
    const lane = bar(XP.levelOf(m.skills, 'magic'), BIG && steps[TREE] >= 8 ? BIGS[TREE] : null);
    const kept = (m._bar || []).filter((s) => s && s.action.type === 'consume');
    m._bar = [...lane, ...kept];
  },
};
const sum = (o) => Object.values(o || {}).reduce((a, b) => a + b, 0);
