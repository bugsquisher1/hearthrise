// ════════════════════════════════════════════════════════════════════════
// src/social/inspect.js — ANOTHER PLAYER'S HERO AS IT STANDS, READ FROM THE SERVER.
//
// inspectOf(server, target, slot) asks hr_inspect for one character's equipped
// items and how it looks (1305-inspect-hero.sql lists every field a stranger may
// see). The server answers the WORN items only, never a bag, a bank, gold or
// another hero in the same answer, and refuses across a block.
// Read-only: nothing here is kept in any record.
//   → { ok: true, view: { id, name, title, slot, level, role, look, stats, skills, gear } } | { ok: false, error }
//   look    { sprite, colors }: the outfit the town draws and its four dyes (null: drawn as the art is), or null
//   stats   { hp, mana }: the hero's maximums, each null when not sent · skills: [{ id, level }]
//   gear    [{ slot, item, piece, temper }]: piece { base, rarity, traits, signature, il } for a Rare, Very Rare or
//           Signature (the shape src/shell/item-standing.js reads), else null; temper: its seated rank, else 0
// ════════════════════════════════════════════════════════════════════════
import { clanOf } from './friends.js';
import { roleForWeapon } from '../data/hunt-roles.js';
import { TITLE_WORDS } from '../data/titles.js';
import { t } from '../data/player-text.js';
import { say } from '../data/lang.js';
import { outfitSprite } from '../data/hunt-outfits.js';
import { dyeKeyOf } from '../data/outfits.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ID = /^[a-z0-9_]{1,64}$/;

const RARITIES = new Set(['rare', 'very_rare', 'signature']);
const SKILLS = Object.freeze(['melee', 'ranged', 'magic', 'defense']);
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const idOf = (v) => (typeof v === 'string' && ID.test(v) ? v : null);
const nat = (v) => (Number.isSafeInteger(v) && v >= 0 ? v : null);

function lookOf(l) {
  if (!isObj(l)) return null;
  const c = l.colors;
  return { sprite: outfitSprite(idOf(l.outfit), idOf(l.role)), colors: dyeKeyOf(c) ? { head: c.head, body: c.body, legs: c.legs, feet: c.feet } : null };
}
function pieceOf(p, base) {
  if (!isObj(p) || !RARITIES.has(p.rarity)) return null;
  const traits = (Array.isArray(p.traits) ? p.traits : []).filter((x) => isObj(x) && idOf(x.id) && Number.isInteger(x.rank) && x.rank >= 1).map((x) => ({ id: x.id, rank: x.rank }));
  return { base, rarity: p.rarity, traits, signature: idOf(p.signature), il: nat(p.il) };
}

/** The server's inspect answer as a view, or null. Pure. */
function inspectView(b) {
  if (!b || b.ok !== true || typeof b.id !== 'string' || !UUID.test(b.id) || !Array.isArray(b.gear)) return null;
  const weapon = typeof b.weapon === 'string' && ID.test(b.weapon) ? b.weapon : null;
  return {
    id: b.id,
    name: typeof b.name === 'string' && b.name.trim() ? b.name.trim().slice(0, 24) : t('social.adventurer'),
    /* the title the hero wears: a catalogue's words (hr_title_of), and refused here if it ever isn't plain words */
    title: typeof b.title === 'string' && TITLE_WORDS.test(b.title) ? say(b.title) : null,
    slot: Number.isInteger(b.slot) ? b.slot : null,
    /* 1650-social-screens.sql: the name that player goes by and their clan, or undefined while the server doesn't say */
    player: typeof b.player === 'string' && b.player.trim() ? b.player.trim().slice(0, 24) : undefined, clan: clanOf(b.clan),
    level: Number.isInteger(b.level) ? b.level : null,
    role: weapon ? roleForWeapon(weapon, typeof b.role === 'string' ? b.role : null) : null,
    look: lookOf(b.look),
    stats: isObj(b.stats) ? { hp: nat(b.stats.max_hp), mana: nat(b.stats.max_mana) } : { hp: null, mana: null },
    skills: isObj(b.skills) ? SKILLS.filter((k) => nat(b.skills[k]) !== null).map((k) => ({ id: k, level: b.skills[k] })) : [],
    gear: b.gear.slice(0, 24).filter((g) => isObj(g) && idOf(g.slot) && idOf(g.item))
      .map((g) => ({ slot: g.slot, item: g.item, piece: pieceOf(g.piece, g.item), temper: nat(g.temper) || 0 })),
  };
}

export async function inspectOf(server, target, slot) {
  const ans = await server.rpc('hr_inspect', { p_target: String(target || ''), p_slot: Number.isInteger(slot) ? slot : null });
  const view = inspectView(ans.body);
  if (view) return { ok: true, view };
  return { ok: false, error: (ans.body && typeof ans.body.error === 'string' && ans.body.error) || ans.error || 'refused' };
}
