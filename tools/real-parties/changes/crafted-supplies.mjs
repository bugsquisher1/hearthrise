// tools/real-parties/changes/crafted-supplies.mjs — the same food, drinks and ammo, crafted or the Shop's (src/data/supply-perks.js: what a crafted one does more).
//   SUPPLIES=shop node tools/real-parties/run.mjs --hold --change tools/real-parties/changes/crafted-supplies.mjs --out shop.json      the Shop's
//   node tools/real-parties/run.mjs --hold --change tools/real-parties/changes/crafted-supplies.mjs --against shop.json               crafted, never out
// Every food and drink slot keeps its supply and its rules. Ammo is the metal of the hero's Level on both sides (a whetstone against a Coarse
// one, as the Shop sells none). A party whose bar is the starting one carries Cooked Shrimp and Turnip Juice.
const SHOP = process.env.SUPPLIES === 'shop';
const metalAt = (level) => (level < 23 ? 'iron' : level < 45 ? 'steel' : 'mithril');
const STARTING = ['cooked_shrimp', 'turnip_juice'];
let rows = [];
export default {
  async setup({ load }) { rows = (await load('src/data/supply-basics.js')).BASIC_SUPPLIES.filter((b) => b.kind === 'heal' || b.kind === 'mana'); },
  member(m, { seat, party }) {
    const bag = m.huntSession.bag, rowOf = (id) => rows.find((b) => b.id === id || b.partner === id), used = new Set();
    const pack = (id) => { bag[id] = { left: 1000000, loaded: 1000000, essential: true }; };
    for (const id of Object.keys(bag)) if (rowOf(id)) delete bag[id];
    if (Array.isArray(m._bar)) {
      const named = new Set();
      m._bar = m._bar.map((s) => {
        const row = s && s.action && s.action.type === 'consume' ? rowOf(s.action.id) : null;
        if (!row) return s;
        if (named.has(row.id)) return null;
        named.add(row.id); used.add(row.partner);
        return { ...s, action: { ...s.action, id: row.id } };
      });
    }
    if (!SHOP) for (const id of used.size ? used : STARTING) pack(id);
    const weapon = String(m.equipment.weapon), metal = metalAt(party.levels[seat]);
    if (/staff|wand|grimoire/.test(weapon)) return;
    const blade = !/bow/.test(weapon), ammo = blade ? (SHOP ? 'coarse' : metal) + '_whetstone' : metal + (weapon.includes('crossbow') ? '_bolts' : '_arrows');
    m.equipment = { ...m.equipment, ammo };
    if (blade || !SHOP) pack(ammo);
  },
};
