// ════════════════════════════════════════════════════════════════════════
// src/social/chat-lines.js — ONE CHAT OR WHISPER ROW, READ SAFELY. PURE.
//
// The server's row shape (hr_chat_row / hr_whisper_row; the Realtime INSERT
// payload carries the same keys) becomes one display line:
//   { id, channel, at (ms), time 'HH:MM' (a private line of an earlier day: 'Dec 20 17:31'), fromId, name, level, role, slot, parts, toId, toName }
// `role` is ALWAYS roleForWeapon(from_weapon, from_role) (src/data/hunt-roles.js):
// the server sends the weapon and the pick, never a role of its own choosing.
// `parts` is the body split into text and item links: an `[[item:<id>]]` marker
// the server checked against hr_items. The client renders a link's name and
// rarity from the catalogue; an id the catalogue does not know shows as plain
// words (a newer server than this client), never as a link.
// A line on the System channel is the SERVER's notice (no player can write it:
// 2026-11-24-rare-broadcast.sql): it reads as one sentence, the hero's name
// first ("Mira found Crown Shard in The Millrace Sewer."), and only there does
// a `[[hunt:<id>]]` marker become the hunt's name; in a player's line it is
// left as typed. A DROPPED PIECE's notice (1207-piece-drop-notice.sql: "found a
// Rare: [[rare:<base>]] ([[trait:<id>:<rank>]])." or "found a Signature:
// [[signature:<id>]].") names it by markers the server read from the piece's own
// row: the piece is a link part carrying `piece` { rarity, base, traits,
// signature } (its name and frame are the catalogue's), each Trait its name and
// rank (named through src/render/source-names.js, the one door, tests/gear-steps.mjs GS-6). Those markers too are a notice's only.
// Anything malformed is null: a line the client cannot read is not shown.
// ════════════════════════════════════════════════════════════════════════
import { roleForWeapon } from '../data/hunt-roles.js';
import { ITEMS } from '../data/items.js';
import { CHAT_LIMITS } from '../data/chat-channels.js';
import { HUNT_INDEX } from '../data/hunts.js';
import { traitName } from '../render/source-names.js';
import { SIGNATURES, SIGNATURE_DROPS } from '../data/signatures.js';
import { t } from '../data/player-text.js';
import { LANG, say, whenLocale } from '../data/lang.js';
import { CLAN_LINES, HERO_LINES, NOTICE_NAMES, TOWN_LINES, findBody, noticeLine } from '../data/server-words.js';
import { inLang, timeLeft } from '../render/format.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CHANNEL = /^(global|trade|system|party:[0-9a-f-]{36}|clan:[0-9a-f-]{36})$/;
const LINK = /\[\[(item|hunt|rare|very_rare|hearthforged|signature|trait):([a-z0-9_]{1,64})(?::([1-9]))?\]\]/g;
/* the markers only a server notice carries (2026-11-24-rare-broadcast.sql, 1207-piece-drop-notice.sql); in a player's line each stays as typed */
const NOTICE_ONLY = new Set(['hunt', 'rare', 'very_rare', 'hearthforged', 'signature', 'trait']);
const ROMAN = Object.freeze(['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX']);
const spelled = (id) => id.replace(/_/g, ' ');
const own = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
const TITLE = /^[A-Za-z][A-Za-z' -]{0,39}$/;
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const str = (v, max) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null);
const int = (v, lo, hi) => (Number.isInteger(v) && v >= lo && v <= hi ? v : null);
const pad = (n) => (n < 10 ? '0' : '') + n;

/** A time as the player's clock reads it, 'HH:MM'. */
export function clockOf(ms, tz) {
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return '--:--';
  return tz === 'utc' ? pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes()) : pad(d.getHours()) + ':' + pad(d.getMinutes());
}

/* A private line is read for 30 days (1797-private-messages-kept.sql), so one of an earlier day says which. */
const DAY = inLang(() => new Intl.DateTimeFormat(whenLocale(), { month: 'short', day: 'numeric' }));
const DAY_UTC = inLang(() => new Intl.DateTimeFormat(whenLocale(), { month: 'short', day: 'numeric', timeZone: 'UTC' }));
function whenOf(ms, tz) {
  const day = (tz === 'utc' ? DAY_UTC : DAY)(), on = day.format(ms);
  return on === day.format(Date.now()) ? clockOf(ms, tz) : on + ' ' + clockOf(ms, tz);
}

/* A dropped piece's link part, or its words where this build's catalogue does not know it (a newer server than this client). */
function pieceLink(kind, id) {
  if (kind === 'signature') {
    const base = own(SIGNATURES, id) && own(SIGNATURE_DROPS, id) ? SIGNATURE_DROPS[id].base : null;
    return base && ITEMS[base] ? { item: base, piece: { rarity: 'signature', base, traits: [], signature: id } }
      : { text: own(SIGNATURES, id) ? SIGNATURES[id].name : spelled(id) };
  }
  return ITEMS[id] ? { item: id, piece: { rarity: kind, base: id, traits: [], signature: null } } : { text: spelled(id) };
}

/** A body as parts: [{ text }] and [{ item, piece? }] in order. `notice`: a server notice, whose hunt and piece markers are read. */
export function partsOf(body, notice) {
  const out = [];
  let last = 0, piece = null;
  for (const m of String(body).matchAll(LINK)) {
    const [whole, kind, id, rank] = m;
    if (NOTICE_ONLY.has(kind) ? !notice : rank !== undefined) continue;
    if (m.index > last) out.push({ text: body.slice(last, m.index) });
    last = m.index + whole.length;
    if (kind === 'hunt') out.push({ text: (HUNT_INDEX[id] && HUNT_INDEX[id].name) || t('social.a_hunt') });
    else if (kind === 'trait') {
      /* a Trait the piece before it carries: its name and rank as words, and onto that piece (its card lists it) */
      const known = traitName(id);
      out.push({ text: (known || spelled(id)) + (rank ? ' ' + ROMAN[Number(rank)] : '') });
      if (piece && known && rank) piece.piece.traits.push({ id, rank: Number(rank) });
    } else if (kind === 'item') out.push(ITEMS[id] ? { item: id } : { text: spelled(id) });
    else {
      const part = pieceLink(kind, id);
      piece = part.piece ? part : null;
      out.push(part);
    }
  }
  if (last < body.length) out.push({ text: body.slice(last) });
  return notice ? standingInked(out) : out;
}

/* A found piece's notice says its standing in that standing's own ink, as its link is drawn: the words become a part of their own, { text, std }
   (std is a src/shell/item-standing.js standing). The words are the ones noticeLine wrote, in the player's language. A sealed find names no
   piece, only its Seal (1511-rare-sealed.sql: "found a Very Rare Seal."), in the server's English. */
const serverName = (std) => std.split('_').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');   // very_rare: the server's own "Very Rare"
const SEALED = /^found a (Very Rare|Rare|Signature) Seal\.$/;
function standingInked(parts) {
  const found = parts.find((p) => p.piece);
  const seal = !found && parts.length === 1 ? SEALED.exec(parts[0].text || '') : null;
  const std = found ? found.piece.rarity : seal ? seal[1].toLowerCase().replace(' ', '_') : null;
  if (!std) return parts;
  const words = NOTICE_NAMES[serverName(std)];
  const i = parts.findIndex((p) => typeof p.text === 'string' && p.text.includes(words));
  if (i < 0) return parts;
  const at = parts[i].text.indexOf(words);
  const cut = [{ text: parts[i].text.slice(0, at) }, { text: words, std }, { text: parts[i].text.slice(at + words.length) }];
  return [...parts.slice(0, i), ...cut.filter((p) => p.text), ...parts.slice(i + 1)];
}

/** The marker the server stores for a linked catalogue item. */
const linkMarker = (id) => '[[item:' + id + ']]';

/** The words an item link shows in the input box: its catalogue name in brackets. */
/** The two Levels in a refusal that asks for one (3010): the Level it opens at, the account's highest hero. */
export const levelsOf = (b) => (b && Number.isSafeInteger(b.need) && Number.isSafeInteger(b.level) ? { need: b.need, level: b.level } : {});
export const linkLabel = (id) => '[' + ((ITEMS[id] && ITEMS[id].n) || String(id).replace(/_/g, ' ')) + ']';

/**
 * The body to send: the typed text with each linked item's label (still present)
 * turned back into its marker. Only catalogue ids become markers, at most
 * CHAT_LIMITS.linksMax; a label the player deleted is simply not a link.
 */
export function bodyOf(text, links) {
  let out = String(text || '').trim();
  let n = 0;
  for (const id of links || []) {
    if (n >= CHAT_LIMITS.linksMax || !ITEMS[id]) continue;
    const label = linkLabel(id);
    const at = out.indexOf(label);
    if (at < 0) continue;
    out = out.slice(0, at) + linkMarker(id) + out.slice(at + label.length);
    n++;
  }
  return out;
}

/* the server's line of what a Game Master announced (2071-gm-notices.sql): it tells the page to read the notice itself (notice-watch.js) */
const ANNOUNCED = /^(?:server shutdown(?:: | moved: | canceled$)|server online$|announcement: )/;
/* a town notice that names a time (server-words.js TOWN_LINES): what it says changes as that time comes nearer */
const TIMED = / UTC$/;
/** A line's parts at `now`, the server's clock: a notice with a time still to come says how long is left, so it is read again at each draw. */
export const partsAt = (l, now) => (l.reads && Number.isFinite(now) ? l.reads(now) : l.parts || []);

/* The server's line of a found Rare, Very Rare or Signature (1511-rare-sealed.sql v_body): `finds` on its line names the finder. */
const FOUND = /^found a (Rare|Very Rare|Signature)\b/;
/* ...and of a found item (its `find` says which, as a piece's says its rarity: src/session/find-hold.js) */
const FOUND_ITEM = /^found \[\[item:([a-z0-9_]{1,64})\]\] in /;
function findIn(body) {
  const piece = FOUND.exec(body), item = piece ? null : FOUND_ITEM.exec(body);
  return piece ? { rarity: piece[1].toLowerCase().replace(' ', '_') } : item ? { item: item[1] } : null;
}
/* How far the finder's own alert and the server's line of one find may stand apart (piece-words.js PIECE_NEWS_MS: an alert is told that long). */
const FIND_MS = 10 * 60 * 1000;

/** `lines` with each find said once: an own alert of a find (`foundBy`, chat-store.js) goes where the server's line says the same find ("Orla found a
 *  Rare Seal."), one for one; with the server's line missing (it tells only so many a day, and none of a hero who asked for quiet) it stays. Pure. */
export function findsOnce(lines) {
  const told = lines.filter((l) => l.finds);
  if (!told.length) return lines;
  return lines.filter((l) => {
    const i = l.foundBy ? told.findIndex((s) => s.finds === l.foundBy && Math.abs(s.at - l.at) <= FIND_MS) : -1;
    if (i >= 0) told.splice(i, 1);
    return i < 0;
  });
}

/** A line as it is drawn: a found piece's link says its Traits, so the ones listed after it in brackets go ("[Leather Chaps · Sluice Rush I] (Sluice Rush I)",
 *  a fresh player, 2026-12-31); a list the link does not hold whole stays. Pure. */
export function drawnParts(parts) {
  const at = parts.findIndex((p) => p.piece && (p.piece.traits || []).length), traits = at < 0 ? 0 : parts[at].piece.traits.length;
  if (!traits) return parts;
  const end = parts.findIndex((p, i) => i > at && !p.piece && typeof p.text === 'string' && p.text.startsWith(')'));
  if (end < 0 || !/^ \($/.test(parts[at + 1].text || '') || parts.slice(at + 2, end).filter((p) => p.text !== ' · ').length !== traits) return parts;
  return [...parts.slice(0, at + 1), { ...parts[end], text: parts[end].text.slice(1) }, ...parts.slice(end + 1)];
}

/** An own find no server line tells, in that line's own words (hunting review 2026-12-23, H121): the finder, its standing in its ink, piece `p`
 *  (src/session/piece-sections.js) a link. Pure. */
export function findParts(name, p) {
  const std = serverName(p.rarity), traits = (p.traits || []).map((x) => '[[trait:' + x.id + ':' + x.rank + ']]').join(' · ');
  const what = p.rarity === 'signature' && p.signature ? '[[signature:' + p.signature + ']]' : '[[' + p.rarity + ':' + p.base + ']]' + (traits ? ' (' + traits + ')' : '');
  return [{ text: name + ' ' }, ...partsOf(noticeLine(HERO_LINES, findBody(std, p.unopened ? null : what)), true)];
}

/**
 * One server row as a display line, or null.
 * @param {any} row
 * @param {{tz?: string}} [o]
 */
export function lineOf(row, o = {}) {
  if (!isObj(row) || typeof row.id !== 'string' || !UUID.test(row.id)) return null;
  /* a line this account sent to a hero the server names with no id (2124) is a whisper by its name */
  const whisper = typeof row.to_id === 'string' || (row.to_id == null && typeof row.channel !== 'string' && !!str(row.to_name, 24));
  if (!whisper && !(typeof row.channel === 'string' && CHANNEL.test(row.channel))) return null;
  if (whisper && row.to_id != null && !UUID.test(row.to_id)) return null;
  const body = typeof row.body === 'string' ? row.body.slice(0, CHAT_LIMITS.bodyMax) : '';
  const at = Date.parse(row.created_at);
  if (!body || !Number.isFinite(at)) return null;
  const weapon = str(row.from_weapon, 32);
  const name = str(row.from_name, 24) || t('social.adventurer');
  const fromId = typeof row.from_id === 'string' && UUID.test(row.from_id) ? row.from_id : null;
  /* The Game Master's line (2027-03-13-gm-tools.sql hr_gm_say): no client writes this channel, so the server's role stamp is the mark. */
  if (!whisper && row.channel === 'system' && row.from_role === 'game_master') {
    return { id: row.id, channel: 'system', at, time: clockOf(at, o.tz), fromId: null, name: t('social.game_master'), level: null, role: null,
      slot: null, parts: [{ text: t('social.game_master_2') + ' ' }, ...partsOf(body, true)], toId: null, toName: null, system: true };
  }
  /* A System row is the server's notice: one sentence, the hero's name first, no level or role tag. A town notice (a powder on the Hearth)
     is one too: with no Local channel it is written to System (1041-social-clans.sql hr_chat_zone_of), and no player can write System. */
  if (!whisper && row.channel === 'system') {
    const find = fromId ? findIn(body) : null;
    const reads = (now) => partsOf(noticeLine(TOWN_LINES, name + ' ' + body, { at, now, left: timeLeft }), true);
    return { id: row.id, channel: row.channel, at, time: clockOf(at, o.tz), fromId, name, level: null, role: null, ...(fromId && FOUND.test(body) ? { finds: name } : null), find,
      slot: int(row.from_slot, 0, 32), parts: fromId ? [{ text: name + ' ' }, ...partsOf(noticeLine(HERO_LINES, body), true)] : reads(at),
      toId: null, toName: null, system: true, ...(!fromId && ANNOUNCED.test(body) ? { announced: body.startsWith('server shutdown: ') ? 'shutdown' : 'change' } : null), ...(!fromId && (TIMED.test(body) || LANG() !== 'en') ? { reads } : null) };   // in another language an event's name may come after its line
  }
  /* The server's line in a clan's chat (1572-clan-basics.sql hr_clan_notice): a player's line there always names its sender, so none is the mark. */
  if (!whisper && !fromId && typeof row.channel === 'string' && row.channel.startsWith('clan:')) {
    return { id: row.id, channel: row.channel, at, time: clockOf(at, o.tz), fromId: null, name, level: null, role: null,
      slot: null, parts: [{ text: noticeLine(CLAN_LINES, name + ' ' + body) }], toId: null, toName: null, system: true };
  }
  return {
    id: row.id,
    channel: whisper ? null : row.channel,
    at,
    time: whisper ? whenOf(at, o.tz) : clockOf(at, o.tz),
    fromId,
    name,
    /* the title the hero wore when it spoke: a catalogue's words (hr_title_of), stamped by the server */
    title: !whisper && typeof row.from_title === 'string' && TITLE.test(row.from_title) ? say(row.from_title) : null,
    /* a paid Town Crier line: the server's flag, drawn with its gold bar */
    crier: !whisper && row.crier === true,
    level: int(row.from_level, 0, 10000),
    role: weapon ? roleForWeapon(weapon, str(row.from_role, 32)) : null,
    slot: int(row.from_slot, 0, 32),
    parts: partsOf(body),
    toId: whisper ? row.to_id || null : null,
    toName: whisper ? str(row.to_name, 24) || t('social.adventurer') : null,
  };
}

/**
 * A system line (a server notice row, or an alert the client was told of): { id, at, time, parts, system: true }.
 * @param {{tz?: string}} [o]
 */
export function systemLine(id, text, at, o = {}) {
  return { id: String(id), channel: 'system', at, time: clockOf(at, o.tz), fromId: null, name: null, level: null,
    role: null, slot: null, parts: [{ text: String(text).slice(0, 300) }], toId: null, toName: null, system: true };
}

/**
 * A townsperson's line (a town crier, src/shell/town-criers.js): { id, at, time, name, parts, npc: true }. Local and display-only:
 * never a server row, never sent, never another player's; `name` is the speaker (no player menu) and a part may carry `goto`,
 * a src/shell/goto.js target the chat draws as a link.
 * @param {{tz?: string}} [o]
 */
export function npcLine(id, name, parts, at, o = {}) {
  return { id: String(id), channel: null, at, time: clockOf(at, o.tz), fromId: null, name: String(name).slice(0, 40), level: null,
    role: null, slot: null, parts: parts.slice(0, 8), toId: null, toName: null, system: false, npc: true };
}

/** Which fixed tab a chat line belongs to, given the party and clan channels the server named (there is no Local tab, GR-69). */
export function tabOfChannel(channel, party, clan) {
  if (channel === 'global' || channel === 'trade') return channel;
  if (channel === 'system') return 'system';
  if (party && channel === party) return 'party';
  if (clan && channel === clan) return 'clan';
  return null;
}
