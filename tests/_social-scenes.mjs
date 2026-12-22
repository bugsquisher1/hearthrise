// tests/_social-scenes.mjs — the stub accounts tests/social-iron.mjs plays the social windows on (?ui=iron): a party of two players' heroes, a hero
// alone, friends, a clan and a board, each in the shape the server sends (1650-social-screens.sql and the reads before it).
import { UID } from './_client-harness.mjs';

export const id = (n) => 'aaaaaaaa-0000-4000-8000-' + String(n).padStart(12, '0');
export const ROOK = id(1), WREN = id(2), ASHBY = id(3), PARTY = id(90);
const HUNT = ['hunt', 'hunt_analyzer', 'hunt_track', 'hunt_events', 'party', 'party_people', 'party_invites'];
const BARE = { ended: null, hunting: false, away: false, seat_ms: null, stamina_low_ms: null };
export const seat = (n, name, level, weapon, o = {}) => Object.assign({ seat: n, name, level, weapon, hp: 480, hp_max: 640, mana: 90, mana_max: 150 }, BARE, o);

/** In town, alone. */
export const alone = (e) => {
  for (const k of HUNT) delete e[k];
  e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null, gold: 90000, gold_v: 9 });
  e.gold = 90000;
  e.party_invites = [];
};
/** The hero's own party: two of this account's seats' shape and a friend's two, led by the hero (or by the friend). */
export const party = (o = {}) => (e) => {
  alone(e);
  const more = o.hunting ? { hunting: true } : {};
  e.party = { id: PARTY, hunt: 'mill_cellar', max: 4, self_seat: 0, leader_seat: o.friendLeads ? 2 : 0, hold_seat: null, leave_together: false, invited: o.invited || [],
    members: [seat(0, 'Maela', 14, 'staff', more), seat(1, 'Bram', 13, 'sword', more), seat(2, 'Rook', 15, 'bow', more), seat(3, 'Tamsyn', 12, 'wand', more)].slice(0, o.size || 4) };
  e.party_people = [{ seat: 2, user: ROOK, slot: 0, name: 'Rook', player: 'Rook', outfit: null }, { seat: 3, user: ROOK, slot: 1, name: 'Tamsyn', player: 'Rook', outfit: null }].slice(0, Math.max(0, (o.size || 4) - 2));
};
/** Two invitations wait. */
export const invited = (e) => { alone(e); e.party_invites = [{ id: id(70), hunt: 'mill_cellar', from: 'Rook', joins: [0] }, { id: id(71), hunt: null, from: 'Wren' }]; };

export const GUIDE = { ok: true, state: 'waiting', why: null, guide: 'tracker', shares: 2, share_max: 4, fee: 6480, guides: [{ guide: 'tracker', luck_pm: 50, xp_pm: 0 }, { guide: 'drillmaster', luck_pm: 0, xp_pm: 30 }], paid: [{ name: 'Maela', n: 1 }, { name: 'Rook', n: 1 }] };

const hero = (slot, name, level, role, o = {}) => ({ slot, name, level, role, outfit: null, ...o });
/** hr_social_state with everything the server says (1650), or `old`: as it answered before. */
export const friends = (old) => ({ ok: true, self: UID, blocks: [{ id: id(9), name: 'Grendel', slot: 0 }],
  incoming: [{ id: id(5), name: 'Osric', slot: 0 }], outgoing: [{ id: id(6), name: 'Petra', slot: 0 }],
  friends: [{ id: ROOK, name: 'Rook', slot: 0, online: true, doing: { kind: 'hunting', hunt: 'mill_cellar' } }, { id: WREN, name: 'Wren', slot: 0, online: true, doing: { kind: 'town' } },
    { id: ASHBY, name: 'Ashby', slot: 0, online: false, doing: null, seen_min: 155 }, { id: id(4), name: 'Druid', slot: 0, online: false, doing: null, seen_min: 9000 }]
    .map((f, i) => (old ? f : Object.assign(f, { favorite: i === 1 || i === 2, note: i === 0 ? 'Good tank, plays most evenings.' : null, clan: i < 2 ? { name: 'Emberwatch', tag: 'EMBR' } : null,
      heroes: i === 3 ? [hero(0, 'Druid', 9, 'healer')] : [hero(0, f.name, 15 - i, 'ranger'), hero(1, 'Tamsyn', 12, 'healer'), hero(2, 'Holt', 12, 'tank'), hero(3, 'Ysolde', 11, 'mage')] }))) });

/** hr_inspect's answer for a friend's hero. */
export const profile = (b) => ({ ok: true, id: ROOK, slot: b && b.p_slot || 0, name: ['Rook', 'Tamsyn', 'Holt', 'Ysolde'][(b && b.p_slot) || 0], player: 'Rook', clan: { name: 'Emberwatch', tag: 'EMBR' }, title: null, level: 15, weapon: 'bow', role: 'ranger',
  look: { outfit: null, role: 'ranger', colors: null }, stats: { max_hp: 704, max_mana: 212 }, skills: { melee: 6, ranged: 17, magic: 5, defense: 12 },
  gear: [['helmet', 'bronze_helm'], ['body', 'leather_body'], ['pants', 'leather_pants'], ['boots', 'leather_boots'], ['gloves', 'leather_gloves'], ['weapon', 'practice_bow'], ['cape', 'woolen_cloak'], ['ammo', 'bronze_arrows'], ['necklace', 'wolfbone_torc']].map(([slot, item]) => ({ slot, item, temper: 0 })) });
