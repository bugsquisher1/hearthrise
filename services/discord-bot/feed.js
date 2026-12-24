// ════════════════════════════════════════════════════════════════════════
// services/discord-bot/feed.js — THE GAME'S BIG MOMENTS, WRITTEN TO THE FEED CHANNEL (2241-discord-feed.sql files and caps them).
//
// The database calls this function when a moment is due. The call says nothing but that: `x-hr-feed` carries the sha256 of the bot's own key, which
// the caller can only know by being that database, and which opens nothing. What to write is then asked for with the key itself.
//   1  hr_bot_feed_take hands out the next few, and is told which of the last ones reached Discord
//   2  each becomes one silent message in the channel, through the channel's own webhook address (HR_BOT_FEED_HOOK)
//   3  a message Discord refused stays untold, and the database hands it out again, three times in all
// A moment names a hero by its name in the game and nothing else of the player's. `deps`: { take(told, more), send(message, file), book, art, config }.
// ════════════════════════════════════════════════════════════════════════
import { depthOf } from '../../src/session/danger-sections.js';
import { momentStrip } from './picture.js';
import { cut, plain } from './words.js';

const SILENT = 4096, ROUNDS = 5;
const COLOR = { signature: 0xd9793b, very_rare: 0x9a6bd1, boss: 0xb5463c, depth: 0x5b8fa8, climb: 0x5b8fa8, level: 0xc9a24b, worldboss: 0x7a9a4e };
const CLIMBS = { tower: ['the Tower', 'Floor'], catacomb: ['the Catacombs', 'Depth'], catacomb_party: ['the Catacombs as a party', 'Depth'] };

const placeOf = (book, id) => (book.grounds.find((g) => g.id === id) || {}).name || null;
const list = (names) => (names.length < 2 ? names[0] || '' : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);

/** One moment as an embed and `strip`, what its picture shows (./picture.js momentStrip), or null when there is nothing worth a message (a deeper step of the same Depth, an item this build doesn't know). */
export function moment(p, book) {
  const f = p.facts || {}, heroes = p.heroes || [], looks = heroes.map((h) => h.look), names = heroes.map((h) => plain(h.name)), who = names[0], where = placeOf(book, f.place);
  const hero = [`Level ${p.level}`, book.roles[p.role]].filter(Boolean).join(' ');
  if (p.kind !== 'worldboss' && !who) return null;
  if (p.kind === 'find') {
    const id = f.rarity === 'signature' ? f.signature : f.item, row = book.items.find((i) => i.id === id) || book.items.find((i) => i.id === f.item), name = book.names[id];
    if (!name) return null;
    const traits = (f.traits || []).map((t) => (book.traits[t.id] ? `${book.traits[t.id]} ${t.rank}` : null)).filter(Boolean);
    return { color: COLOR[f.rarity], title: `${who} found ${f.rarity === 'signature' ? `a Signature: ${name}` : `a Very Rare ${name}`}`,
      description: [traits.join(' · ') || (f.rarity === 'signature' && row && row.rule) || '', [where, hero].filter(Boolean).join(' · ')].filter(Boolean).join('\n'), strip: { looks, item: row && row.id, rarity: f.rarity } };
  }
  if (p.kind === 'boss') {
    const boss = book.bosses[f.monster];
    return boss ? { color: COLOR.boss, title: `${who} beat ${boss.name} for the first time`, description: [boss.place, hero].filter(Boolean).join(' · '), strip: { looks, boss: f.monster } } : null;
  }
  if (p.kind === 'depth') {
    const now = depthOf(f.place, f.score), was = f.was ? depthOf(f.place, f.was) : null;
    if (!where || !now || (was && was.depth >= now.depth)) return null;
    return { color: COLOR.depth, title: `New record in ${where}: Depth ${now.depth}`, description: `${list(names)}${was ? `\nThe old record was Depth ${was.depth}` : ''}`, strip: { looks, big: [now.depth, 'Depth'] } };
  }
  if (p.kind === 'climb') {
    const [name, unit] = CLIMBS[f.place] || [];
    return name ? { color: COLOR.climb, title: `New record in ${name}: ${unit} ${f.score}`, description: `${list(names)}${f.was ? `\nThe old record was ${unit} ${f.was}` : ''}`, strip: { looks, big: [f.score, unit] } } : null;
  }
  if (p.kind === 'level') return { color: COLOR.level, title: `${who} hit Level ${f.level}`, ...(book.roles[p.role] ? { description: book.roles[p.role] } : {}), strip: { looks, big: [f.level, 'Level'] } };
  if (p.kind === 'worldboss') return { color: COLOR.worldboss, title: 'Mossback is down', description: 'Everyone who hit him, go get your rewards.', strip: { looks: [], boss: 'mossback' } };
  return null;
}

const same = (a, b) => { let d = a.length ^ b.length; for (let i = 0; i < b.length; i++) d |= (a.charCodeAt(i) || 0) ^ b.charCodeAt(i); return d === 0; };
async function sha(text) { return [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))].map((b) => b.toString(16).padStart(2, '0')).join(''); }

/** The database's call: true when `mark` is this bot's key's sha256. */
export const isOurs = async (mark, key) => !!key && same(String(mark || ''), await sha(key));

const FILE = 'moment.png';
/* One moment to the channel: false when Discord didn't take it. One that says nothing counts as told. */
async function post(p, deps) {
  const said = moment(p, deps.book);
  if (!said) return true;
  const { strip, ...e } = said, bytes = deps.art ? await momentStrip(deps.art, strip).catch(() => null) : null;
  return deps.send({ embeds: [{ ...e, title: cut(e.title, 256), ...(e.description ? { description: cut(e.description, 1000) } : {}), ...(bytes ? { image: { url: 'attachment://' + FILE } } : {}), timestamp: p.at }],
    allowed_mentions: { parse: [] }, flags: SILENT }, bytes && { name: FILE, bytes, alt: said.title.replace(/\\/g, '') });
}

/** Writes what is due; the ids Discord took. */
export async function tell(deps) {
  let told = [], all = [];
  for (let n = 0; n < ROUNDS; n++) {
    const r = await deps.take(told, true);
    told = [];
    if (!r || !r.ok || !(r.posts || []).length) return all;
    let stop = false;
    for (const p of r.posts) {
      if (!(await post(p, deps))) { stop = true; break; }
      told.push(p.id);
    }
    all = all.concat(told);
    if (stop) { await deps.take(told, false); return all; }
  }
  await deps.take(told, false);
  return all;
}
