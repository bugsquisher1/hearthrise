// ════════════════════════════════════════════════════════════════════════
// services/discord-bot/commands.js — THE BOT'S COMMANDS: what Discord lists, and what each one answers.
//
//   /online          players and heroes in the game now, by what they're doing     the game's own count (hr_bot_ask)
//   /events          the live event that's on and what comes next                  the server's own calendar (hr_bot_ask)
//   /hero <name>     a hero's Level, combat skills and worn gear                   what Inspect shows a stranger, less the look (hr_bot_ask)
//   /item <name>     what an item is, where it comes from and what it's for        the book (tools/lib/discord-book.mjs)
//   /ground <name>   a hunting ground's Levels, monsters and best drops            the book
//
// Every fact is the game's: the book is written by the same functions the item card and the Hunts window call, and nothing here types a number of its
// own. The voice is Tyler's in Discord (short, casual, "I"), so these lines are no interface text and the language guide's title case stays inside
// the game's own names. A name a player chose is escaped before it is shown.
// ════════════════════════════════════════════════════════════════════════
const GOLD = 0xc9a24b;
const SITE = 'https://hearthrise.net/';
const NAME = (description, autocomplete) => [{ type: 3, name: 'name', description, required: true, autocomplete, max_length: 60 }];

/** What tools/discord-bot.local.mjs registers, on our server alone. */
export const COMMANDS = [
  { name: 'online', description: "Who's in the game right now" },
  { name: 'events', description: "What event is on, and what's next" },
  { name: 'hero', description: 'Look up a hero', options: NAME("The hero's name", false) },
  { name: 'item', description: 'What an item does and where to get it', options: NAME('Start typing an item', true) },
  { name: 'ground', description: 'What lives in a hunting ground and what it drops', options: NAME('Start typing a hunting ground', true) },
].map((c) => ({ type: 1, ...c }));

const plain = (s) => String(s).replace(/[\\*_~`|>#[\]()<@:-]/g, '\\$&');
const fold = (s) => String(s).toLowerCase().normalize('NFD').replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim();
const count = (n, one, many = one + 's') => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;
const cut = (s, max) => (s.length > max ? s.slice(0, max - 1) + '…' : s);
const lines = (list, max = 1024) => { const out = []; let size = 0; for (const l of list) { size += l.length + 1; if (size > max) break; out.push(l); } return out.join('\n'); };
const field = (name, value, inline = false) => ({ name, value: cut(value, 1024), inline });
const embed = (e) => ({ data: { embeds: [{ color: GOLD, ...e, fields: (e.fields || []).filter((f) => f.value) }] } });
const quietly = (text) => ({ data: text, hidden: true });
const DOWN = quietly("The game didn't answer me. Try again in a bit.");
const odds = (chance) => (chance >= 0.1 ? `${Math.round(chance * 100)}%` : `1 in ${Math.round(1 / chance).toLocaleString('en-US')}`);

/* one line a monster and chance: "Goblin Skulker, 1 in 252 each: Willow Longbow, Steel Gauntlets" */
function finds(list) {
  const by = new Map();
  for (const f of list) { const k = `${f.from}, ${odds(f.chance)}`; by.set(k, [...(by.get(k) || []), f.name]); }
  return [...by].map(([k, names]) => `**${k}${names.length > 1 ? ' each' : ''}**: ${names.join(', ')}`);
}

const rowsFor = (book, command) => (command === 'item' ? book.items : command === 'ground' ? book.grounds : []);

/** The rows whose name holds every word typed: the name that starts with it first, then the shortest. */
function search(rows, typed) {
  const want = fold(typed), words = want.split(' ').filter(Boolean);
  const rank = (r) => { const n = fold(r.name); return n === want ? 0 : n.startsWith(want) ? 1 : 2; };
  return rows.filter((r) => { const n = fold(r.name); return words.every((w) => n.includes(w)); })
    .sort((a, b) => rank(a) - rank(b) || a.name.length - b.name.length || (a.name < b.name ? -1 : 1));
}

/** Discord's list under the box while a member types: at most 25. */
export function suggest(book, command, typed) {
  const rows = rowsFor(book, command);
  return (typed.trim() || command !== 'ground' ? search(rows, typed) : rows).slice(0, 25).map((r) => ({ name: cut(r.name, 100), value: r.id }));
}

/* a pick from the list sends the id; a name typed and sent sends the words */
const found = (book, command, typed) => rowsFor(book, command).find((r) => r.id === typed) || (fold(typed) ? search(rowsFor(book, command), typed)[0] : null) || null;

const DOING = [['hunting', 'hunting'], ['tower', 'in the Tower'], ['crafting', 'crafting'], ['gathering', 'gathering'], ['training', 'training'], ['hearth', 'feeding the Hearth'], ['town', 'in town']];
function online(r) {
  if (!r.ok) return DOWN;
  if (!r.players) return { data: "Nobody's in right now. Go be first: " + SITE };
  const by = DOING.filter(([k]) => r.by && r.by[k] > 0).map(([k, words]) => `${r.by[k].toLocaleString('en-US')} ${words}`);
  return { data: `**${count(r.players, 'player')}** in the game with **${count(r.heroes, 'hero', 'heroes')}**.${by.length ? '\n' + by.join(', ') : ''}` };
}

/* An event written as rows that meet (src/data/live-events.js `joins`) is one event. */
function joined(rows, book) {
  const out = [];
  for (const e of rows.slice().sort((a, b) => Date.parse(a.starts) - Date.parse(b.starts))) {
    const known = book.events[e.id] || {}, name = (e.names && e.names.en) || known.name;
    if (!name || e.over) continue;
    const head = out.find((x) => x.name === name && x.pm === e.pm && x.ends === Date.parse(e.starts));
    if (head) { head.ends = Date.parse(e.ends); continue; }
    out.push({ name, pm: e.pm, dial: e.dial, ground: known.ground || (e.scope || []).map((id) => (book.grounds.find((g) => g.id === id) || {}).name).find(Boolean) || null, starts: Date.parse(e.starts), ends: Date.parse(e.ends) });
  }
  return out;
}
function does(e) {
  const pct = Math.round((e.pm - 1000) / 10);
  if (e.dial === 'xpPm') return `+${pct}% Level XP${e.ground ? ' in ' + e.ground : ''}`;
  if (e.dial === 'findPm') return `+${pct}% Rare drop chance${e.ground ? ' in ' + e.ground : ''}`;
  return 'World boss';
}
function events(r, book, now) {
  if (!r.ok) return DOWN;
  const stamp = (ms, how) => `<t:${Math.floor(ms / 1000)}:${how}>`;
  const all = joined(r.events || [], book).filter((e) => e.ends > now), on = all.filter((e) => e.starts <= now), next = all.filter((e) => e.starts > now).slice(0, 3);
  if (!all.length) return { data: "Nothing's on and nothing's planned yet." };
  return embed({ title: on.length ? "What's on" : 'Nothing on right now', fields: [
    ...on.map((e) => field(plain(e.name), `${does(e)}\nEnds ${stamp(e.ends, 'R')}`)),
    field('Next up', next.map((e) => `**${plain(e.name)}**: ${does(e)}, starts ${stamp(e.starts, 'f')}`).join('\n')),
  ] });
}

const SKILLS = [['melee', 'Melee'], ['ranged', 'Ranged'], ['magic', 'Magic'], ['defense', 'Defense']];
function hero(r, book) {
  if (!r.ok) return r.error === 'no_hero' ? quietly("Can't find a hero by that name. Check the spelling?") : DOWN;
  const gear = (r.gear || []).map((g) => {
    const name = (g.signature && book.names[g.signature]) || book.names[g.item];
    if (!name) return null;
    const traits = (g.traits || []).map((t) => (book.traits[t.id] ? `${book.traits[t.id]} ${t.rank}` : null)).filter(Boolean);
    return `**${name}**${traits.length ? ': ' + traits.join(', ') : ''}`;
  }).filter(Boolean);
  const role = book.roles[r.role];
  return embed({ title: plain(r.name), description: `Level ${r.level}${role ? ' ' + role : ''}${r.title ? `, ${plain(r.title)}` : ''}`, fields: [
    field('Skills', SKILLS.map(([id, name]) => `${name} ${r.skills[id]}`).join(' · ')),
    field('Wearing', gear.length ? lines(gear) : 'Nothing. Bold.'),
  ] });
}

function item(row) {
  if (!row) return quietly("Can't find that item. Pick one from the list as you type.");
  return embed({ title: row.name, description: [row.kind, row.level ? `Needs Level ${row.level}` : ''].filter(Boolean).join(' · ') + (row.line ? `\n*${row.line}*` : ''),
    ...(row.art ? { thumbnail: { url: SITE + row.art } } : {}), fields: [
      field('Stats', lines(row.stats)), field('Special', row.rule || ''), field('Where to get it', lines(row.from)), field("What it's for", lines(row.uses)),
    ] });
}

function ground(row) {
  if (!row) return quietly("Can't find that hunting ground. Pick one from the list as you type.");
  return embed({ title: row.name, description: `Levels ${row.band[0]} to ${row.band[1]}\n${row.theme}`, fields: [
    field('Monsters', lines(row.monsters.map((m) => `${m.boss ? `**${m.name}** (boss)` : m.name}, Level ${m.level}`))),
    field('Worth hunting for', lines(finds(row.finds))),
    field('Materials', lines(row.materials.map((f) => `${f.name}, ${odds(f.chance)}`))),
  ], footer: { text: 'Chance per kill at the depth you start on' } });
}

/** `{ data, hidden }`: a message Discord shows to the channel, or to the asker alone. */
export async function answer(deps, name, typed) {
  const { book } = deps;
  if (name === 'item') return item(found(book, 'item', typed));
  if (name === 'ground') return ground(found(book, 'ground', typed));
  const r = (await deps.ask(name, name === 'hero' ? typed : null)) || { ok: false };
  return name === 'online' ? online(r) : name === 'events' ? events(r, book, deps.now()) : hero(r, book);
}
