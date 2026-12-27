// tools/lib/discord-book.mjs — THE DISCORD BOT'S BOOK, written by the game's own readers at deploy time (services/discord-bot).
//
// The item card's words (src/shell/item-lore.js, bag-model.js), the wiki's ground pages (src/shell/wiki-model.js) and the calendar's names, as one
// JSON the bot carries. It is never committed: tools/discord-bot.local.mjs writes it from the tree it deploys, so a content change edits no second
// file. An item with no source in the game today (a retired one, one not out yet) is left out of the search; its name stays for a hero who wears it.
// mutant-anchors: none — a library; tests/discord-bot.mjs plays it
import { ITEMS } from '../../src/data/items.js';
import { ITEM_DESC } from '../../src/data/item-descriptions.js';
import { PIXEL_DIR, fileFor } from '../../src/data/item-art.js';
import { MONSTERS } from '../../src/data/monsters.js';
import { SIGNATURES } from '../../src/data/signatures.js';
import { SLAYER_TITLES } from '../../src/data/slayer-titles.js';
import { TRAITS } from '../../src/data/traits.js';
import { HUNT_ROLES } from '../../src/data/hunt-roles.js';
import { LIVE_EVENTS } from '../../src/data/live-events.js';
import { huntName } from '../../src/session/party-sections.js';
import { roleName } from '../../src/shell/role-name.js';
import { statLines } from '../../src/shell/bag-model.js';
import { kindWords, signatureRuleOf, sourcesOf, usesOf, wherePlaces } from '../../src/shell/item-lore.js';
import { dropWhereWords } from '../../src/shell/hunt-ground-facts.js';
import { signaturesOn } from '../../src/shell/loot-odds.js';
import { groundPages } from '../../src/shell/wiki-model.js';

/* where an item comes from: the card's lines, a job's with the Level it opens at */
function sources(id, fromSignature) {
  const placed = wherePlaces(id).map((p) => p.words);
  const said = sourcesOf(id).map((s) => placed.find((p) => p.startsWith(s + ' ')) || s);
  const list = said.length ? said : [dropWhereWords(id)].filter(Boolean);
  return [...new Set(list.concat(fromSignature || []))];
}

/** The bosses whose first kill is told: every creature with a slayer title of its own name, the Rat King, and the world boss (told as his own moment). */
export const bossIds = () => [...new Set(Object.values(SLAYER_TITLES).filter((t) => t.words.startsWith('the Slayer of')).flatMap((t) => t.monsters).concat('rat_king', 'mossback'))];

export function discordBook() {
  const pages = groundPages(), carried = new Map();
  for (const g of pages) for (const s of signaturesOn(g.id)) carried.set(s.id, [...(carried.get(s.id) || []), `Dropped by ${s.monster} at ${g.name}`]);
  const items = Object.keys(ITEMS).map((id) => {
    const from = sources(id, carried.get(id));
    if (!from.length) return null;
    return { id, name: ITEMS[id].n, kind: kindWords(id), level: ITEMS[id].reqSkill === 'level' ? ITEMS[id].reqLv || null : null, line: ITEM_DESC[id] || '',
      art: PIXEL_DIR + fileFor(id), stats: statLines(id).map((s) => `${s.label} ${s.text}`), rule: signatureRuleOf(id) || null, from, uses: usesOf(id) };
  }).filter(Boolean);
  const names = Object.fromEntries(Object.entries(ITEMS).map(([id, r]) => [id, r.n]));
  for (const [id, s] of Object.entries(SIGNATURES)) names[id] = s.name;
  const homes = new Map(pages.flatMap((g) => g.monsters.map((m) => [m.name, g.name])));
  const bosses = Object.fromEntries(bossIds().map((id) => [id, { name: MONSTERS[id].name, place: homes.get(MONSTERS[id].name) || null }]));
  return {
    items, names, bosses,
    grounds: pages.map((g) => ({ id: g.id, name: g.name, band: g.band, theme: g.theme, monsters: g.monsters.map(({ name, level, boss }) => ({ name, level, boss })),
      finds: signaturesOn(g.id).map((s) => ({ name: s.name, from: s.monster, chance: s.chance })).concat(g.drops.filter((d) => d.from).map(({ name, from, chance }) => ({ name, from, chance }))),
      materials: g.drops.filter((d) => !d.from).map(({ name, chance }) => ({ name, chance })) })),
    traits: Object.fromEntries(Object.entries(TRAITS).map(([id, t]) => [id, t.name])),
    roles: Object.fromEntries(Object.keys(HUNT_ROLES).map((id) => [id, roleName(id)])),
    events: Object.fromEntries(Object.entries(LIVE_EVENTS).map(([id, e]) => {
      const place = Array.isArray(e.scope) ? huntName(e.scope[0]) : null;
      return [id, { name: e.words.name.replace('{ground}', place || ''), ground: place }];
    })),
  };
}
