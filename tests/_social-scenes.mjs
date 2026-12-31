// tests/_social-scenes.mjs — the stub accounts tests/social-iron.mjs plays the social windows on (?ui=iron): a party of two players' heroes, a hero
// alone, friends, a clan and a board, each in the shape the server sends (1650-friend-marks.sql, 1651-party-people-names.sql,
// 1652-board-and-profile-looks.sql and the reads before them).
import { UID } from './_client-harness.mjs';
import { catalogueOf } from '../tools/gen-clan-map.mjs';

export const id = (n) => 'aaaaaaaa-0000-4000-8000-' + String(n).padStart(12, '0');
export const ROOK = id(1), WREN = id(2), ASHBY = id(3), PARTY = id(90);
const HUNT = ['hunt', 'hunt_analyzer', 'hunt_track', 'hunt_events', 'party', 'party_people', 'party_invites'];
const BARE = { ended: null, hunting: false, away: false, seat_ms: null, stamina_low_ms: null };
export const seat = (n, name, level, weapon, o = {}) => Object.assign({ seat: n, name, level, weapon, hp: 480, hp_max: 640, mana: 90, mana_max: 150 }, BARE, o);

/* the server's clock on the last scene set, for a page that counts from it */
let AT = Date.now();
/** In town, alone. */
export const alone = (e) => {
  AT = Date.parse(e.now) || AT;
  for (const k of HUNT) delete e[k];
  e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null, gold: 90000, gold_v: 9 });
  e.gold = 90000;
  e.party_invites = [];
};
/** ...at a Level of its own. */
export const levelTo = (e, level) => { e.level = Object.assign({ xp: 100, into: 10, need: 100 }, e.level, { level }); };
/** The hero's own party: two of this account's seats' shape and a friend's two, led by the hero (or by the friend). */
export const party = (o = {}) => (e) => {
  alone(e);
  const more = o.hunting ? { hunting: true } : {};
  e.party = { id: PARTY, hunt: 'mill_cellar', max: 4, self_seat: 0, leader_seat: o.friendLeads ? 2 : 0, hold_seat: null, leave_together: false, fall_together: false, invited: o.invited || [], ...(o.invites ? { invites: o.invites } : {}),
    members: [seat(0, 'Maela', 14, 'staff', more), seat(1, 'Bram', 13, 'sword', more), seat(2, 'Rook', 15, 'bow', more), seat(3, 'Tamsyn', 12, 'wand', more)].slice(0, o.size || 4) };
  e.party_people = [{ seat: 2, user: ROOK, slot: 0, name: 'Rook', player: 'Rook' }, { seat: 3, user: ROOK, slot: 1, name: 'Tamsyn', player: 'Rook' }].slice(0, Math.max(0, (o.size || 4) - 2));
};
/** The scene `env` with the hero out in its hunt (the page's own), so the window stands under the hunt's plate. */
export const inHunt = (env) => (e) => {
  const kept = Object.fromEntries(['hunt', 'hunt_analyzer', 'hunt_track', 'hunt_events'].map((k) => [k, e[k]])), state = e.state;
  env(e);
  Object.assign(e, kept);
  e.state = Object.assign({}, state, { gold: e.state.gold, gold_v: e.state.gold_v });
};
/** Two invitations wait. */
export const invited = (e) => { alone(e); e.party_invites = [{ id: id(70), hunt: 'meadowbrook_thicket', from: 'Rook', share: 2, can: [0, 1], bar: null }, { id: id(71), hunt: null, from: 'Wren', share: 0, can: [0], bar: 'party_full' }]; };

export const GUIDE = { ok: true, state: 'waiting', why: null, guide: 'tracker', shares: 2, share_max: 4, fee: 6480, guides: [{ guide: 'tracker', luck_pm: 50, xp_pm: 0 }, { guide: 'drillmaster', luck_pm: 0, xp_pm: 30 }], paid: [{ name: 'Maela', n: 1 }, { name: 'Rook', n: 1 }] };

const hero = (slot, name, level, role, o = {}) => ({ slot, name, level, role, outfit: null, ...o });
/** hr_social_state with everything the server says, or `old`: as it answered before. */
export const friends = (old) => ({ ok: true, self: UID, blocks: [{ id: id(9), name: 'Grendel', slot: 0 }],
  incoming: [{ id: id(5), name: 'Osric', slot: 0, ...(old ? {} : { level: 11, role: 'tank' }) }], outgoing: [{ id: id(6), name: 'Petra', slot: 0 }],
  friends: [{ id: ROOK, name: 'Rook', slot: 0, online: true, doing: { kind: 'hunting', hunt: 'mill_cellar' } }, { id: WREN, name: 'Wren', slot: 0, online: true, doing: { kind: 'town' } },
    { id: ASHBY, name: 'Ashby', slot: 0, online: false, doing: null, seen_min: 155 }, { id: id(4), name: 'Druid', slot: 0, online: false, doing: null, seen_min: 9000 }]
    .map((f, i) => (old ? f : Object.assign(f, { favorite: i === 1 || i === 2, note: i === 0 ? 'Good tank, plays most evenings.' : null, clan: i < 2 ? { name: 'Emberwatch', tag: 'EMBR' } : null }))) });
/** hr_friend_heroes for the player asked: a friend's four, or the one hero a request names. */
export const heroes = (b) => ({ ok: true, id: b.p_target, clan: null, heroes: b.p_target === id(5) ? [hero(0, 'Osric', 11, 'tank')] : [hero(0, { [ROOK]: 'Rook', [WREN]: 'Wren', [ASHBY]: 'Ashby' }[b.p_target] || 'Druid', 15, 'ranger'), hero(1, 'Tamsyn', 12, 'healer'), hero(2, 'Holt', 12, 'tank'), hero(3, 'Ysolde', 11, 'mage')] });

/** hr_inspect's answer for a friend's hero. */
export const profile = (b) => ({ ok: true, id: ROOK, slot: b && b.p_slot || 0, name: ['Rook', 'Tamsyn', 'Holt', 'Ysolde'][(b && b.p_slot) || 0], player: 'Rook', clan: { name: 'Emberwatch', tag: 'EMBR' }, title: null, level: 15, weapon: 'bow', role: 'ranger',
  look: { outfit: null, role: 'ranger', colors: null }, stats: { max_hp: 704, max_mana: 212 }, skills: { melee: 6, ranged: 17, magic: 5, defense: 12 },
  gear: [['helmet', 'bronze_helm'], ['body', 'leather_body'], ['pants', 'leather_pants'], ['boots', 'leather_boots'], ['gloves', 'leather_gloves'], ['weapon', 'practice_bow'], ['cape', 'woolen_cloak'], ['ammo', 'bronze_arrows'], ['necklace', 'wolfbone_torc']].map(([slot, item]) => ({ slot, item, temper: 0 })) });

/* ── the clan ── */
const CLAN = id(80), card = (n, name, tag, members, policy, leader, o = {}) => ({ id: id(n), name, tag, join_policy: policy, members, member_cap: 30, leader, mine: false, invited: false, invited_by: null, expires_ms: null, request: null, active: Math.min(members, 4), online: Math.min(members, 2), ...o });
const mate = (n, name, role, level, online, doing) => ({ id: n ? id(n) : UID, name, slot: 0, role, level, online, doing: doing || null, joined_ms: 1 });
export const HUNTS = { kind: 'hunting', hunt: 'mill_cellar' }, TRAINS = { kind: 'hunting', hunt: 'training_yard_melee' }, TOWN = { kind: 'town' };
/** hr_clan_roster for a member of a clan: `role` the viewer's; `absent` the leader has been away 16 days. */
export const roster = (role, absent) => ({ ok: true, me: UID, role, price: 100000, invites: [],
  clan: { ...card(80, 'Emberwatch', 'EMBR', 8, 'invite', role === 'leader' ? 'Maela' : 'Ysolde'), id: CLAN, mine: true },
  members: [mate(20, 'Ysolde', role === 'leader' ? 'officer' : 'leader', 44, !absent, absent ? null : HUNTS), mate(21, 'Bramwell', 'officer', 52, false), mate(22, 'Linnet', 'officer', 47, true, HUNTS), mate(0, 'Maela', role, 14, true, TOWN),
    mate(23, 'Orla', 'member', 39, true, TOWN), mate(24, 'Wren', 'member', 30, true, TRAINS), mate(25, 'Hesk', 'member', 41, false, { kind: 'working', trade: 'mining' }), mate(26, 'Edric', 'member', 35, false)],
  invited: role === 'member' ? [] : [{ id: id(30), name: 'Corin', expires_ms: null }], requests: role === 'member' ? [] : [{ id: id(31), name: 'Nessa', slot: 0, level: 12, asked_ms: 1 }, { id: id(32), name: 'Edda', slot: 0, level: 21, asked_ms: 2 }],
  leadership: absent ? { away_days: 16, can_claim: role === 'officer', wait: role === 'officer' ? null : 'member_later', officer_days: 14, member_days: 28 } : null });
/** THE CLAN BOSS as hr_clan_boss_view sends him (2785-clan-boss.sql), over `alone`: 'idle' none called, 'live' the third day, 'fell' his Spoils open. */
export const clanBoss = (stand, more = {}) => (e) => {
  alone(e);
  const H = 3600000, now = Date.parse(e.now) || Date.now(), at = (h) => new Date(now + h * H + 20 * 60000).toISOString(), live = stand === 'live', open = stand === 'open', who = (name, level, hours, points, me = false) => ({ name, level, heroes: hours ? 4 : 0, ms: hours * H, points, me });
  const spoil = (n, base, slot, rarity, claims, more = {}) => ({ n, base, slot, il: 41, rarity, claims, ...more });
  e.clan_boss = { hunt: 'great_drain', monster: 'rat_king_clan', min_level: 10, hours: 72, clan: true, can_call: stand === 'idle', next_call: stand === 'idle' ? null : at(88), cap_ms: 8 * H, reward_ms: 2 * H, claim_falls: 6, luck: 20, last: null,
    fight: stand === 'idle' ? null : { id: id(90), live, open: live || open, starts: at(-41), ends: at(31), join_until: at(7), size: 21000, left: live ? 8610 : 0, fell: live ? null : at(-5), claims_end: live || open ? null : at(19), claims_from: open ? at(31) : null, closed: false,
      attacks: [{ id: 'drain_ambush', n: 500, need: 500, by: 'Wren', counter: 'hunters_mark' }, { id: 'sewer_fever', n: 310, need: 500, by: null, counter: 'clear_spring' }, { id: 'crushing_lash', n: 151, need: 834, by: null, counter: null }],
      members: [who('Wren', 41, 4, 7560), who('Maela', 14, 2, 3570, true), who('Hesk', 41, 1, 1260), who('Orla', 39, 0, 0)],
      spoils: live || open ? [] : [spoil(1, 'iron_sword', 'weapon', 'signature', ['Maela', 'Wren'], { signature: 'barrow_knights_blade' }), spoil(2, 'steel_helm', 'helmet', 'very_rare', ['Hesk'], { traits: [{ id: 'bailey_stand', rank: 2 }, { id: 'first_rank', rank: 1 }] })] },
    mine: stand === 'idle' ? null : { ms: 2 * H, points: 3570, heroes: 4, falls: 4, passed: false, may_claim: !live && !open, piece: live || open ? null : 1 }, owed: live || stand === 'idle' ? null : { item: 'cache_hasks_ford', qty: 1 }, ...more };
};
/* the creatures of a map at Level 20: their grounds, Levels and Health as tools/gen-clan-map.mjs writes them to the server */
const MAP_FOES = catalogueOf().filter((f) => ['coppercap_warrens', 'mosslight_cave', 'hasks_ford', 'wickstead'].includes(f.hunt) && f.ok !== false).map((f) => ({ id: f.id, hunt: f.hunt, kills: 300, level: f.foe, health: f.health, out: false }));
/** THE TORN MAP as hr_clan_map_view sends it (3902-clan-map.sql), on a roster: 'open' two scraps still held (one the viewer's), 'dig' all shared with the
    viewer's dig half done and one creature ruled out, 'won' solved with a chest owed, 'none' the next one waited for. */
export const clanMap = (stand, base = roster('leader')) => () => {
  const now = AT, H = 3600000, it = MAP_FOES[3], open = stand === 'open' || stand === 'dig', all = stand !== 'open';
  const scrap = (n, name, fact, value, o = {}) => ({ n, name, me: false, shared: true, fact, value, ...o });
  const map = stand === 'none' ? null : { id: id(95), found_by: 'Wren', found_hunt: it.hunt, ends_ms: now + 100 * H, open, won: stand === 'won', won_by: stand === 'won' ? 'Maela' : null, answer: stand === 'won' ? it.id : null, shares_ms: all ? null : now + 31 * H,
    scraps: [scrap(1, 'Wren', 'family', 'undead'), scrap(2, 'Maela', 'over', '20', { me: true, shared: all }), scrap(3, 'Orla', 'drop', 'bones'), all ? scrap(4, 'Hesk', 'weapon', 'ranged') : { n: 4, name: 'Hesk', me: false, shared: false }],
    foes: MAP_FOES.map((f, i) => ({ ...f, out: all && i % 4 === 1 })), digs: all ? [{ name: 'Orla', me: false, foe: MAP_FOES[1].id, kills: 300, have: 300, verdict: 'ground' }, { name: 'Maela', me: true, foe: it.id, kills: 300, have: stand === 'won' ? 300 : 142, verdict: stand === 'won' ? 'found' : null }] : [] };
  return { ...base, map: { owed: stand === 'won' ? { item: 'cache_hasks_ford', qty: 3 } : null, caches: 3, cache: 'cache_hasks_ford', members: 2, now_ms: now, dig_at_ms: null, active: 4, low: false, level: 12, next_ms: open ? null : now + 40 * H, map } };
};
/** SUPPLY REQUESTS as hr_clan_requests_view sends them (3903-clan-requests.sql), on a roster: 'open' clan mates ask and the viewer holds some of it, 'mine' the
    viewer asked too, 'none' nobody asks, 'spent' the viewer has sent all a day allows, 'young' its account may not send yet. */
export const clanSupply = (stand, base = roster('leader')) => () => {
  const now = AT, H = 3600000, ask = (n, name, item, qty, given, worth, have, o = {}) => ({ id: id(n), name, me: false, item, qty, given, worth, ends_ms: now + (50 - n / 5) * H, have, room: 30000, gives: given ? [{ name: 'Orla', qty: given }] : [], ...o });
  const theirs = [ask(41, 'Wren', 'iron_bar', 250, 90, 30, 400), ask(42, 'Hesk', 'bones', 500, 0, 12, 60), ask(43, 'Orla', 'steel_bar', 100, 0, 90, 0)];
  return { ...base, supply: { now_ms: now, day_value: 30000, hours: 48, opens_ms: stand === 'young' ? now + 40 * H : null, sent: stand === 'spent' ? 30000 : 3000, got: 0, asks_left: stand === 'mine' ? 3 : 4, list: stand === 'none' ? [] : stand === 'mine' ? [ask(44, 'Maela', 'iron_arrows', 1000, 250, 9, 0, { me: true }), ...theirs] : theirs } };
};
export const GOODS = { ok: true, goods: [['iron_bar', 30], ['bones', 12], ['iron_arrows', 9], ['steel_bar', 90], ['alpha_fang', 450]] };
/** ...and for a hero in none: an invitation waits, one request is out. */
export const clanless = { ok: true, me: UID, role: null, clan: null, price: 100000, members: [], invited: [], leadership: null,
  invites: [card(80, 'Emberwatch', 'EMBR', 13, 'invite', 'Ysolde', { invited: true, invited_by: 'Ysolde' })], requests: [card(83, 'Oath of Cinder', 'OC', 9, 'invite', 'Varric', { request: 'pending' })] };
export const clans = { ok: true, mine: null, clans: [card(81, 'The Lantern Row', 'LRW', 22, 'open', 'Linden'), card(82, 'Millbrook Guard', 'MILL', 30, 'open', 'Hesper'), card(83, 'Oath of Cinder', 'OC', 9, 'invite', 'Varric', { request: 'pending' }), card(84, 'Night Ferry', 'NF', 4, 'invite', 'Odo')] };

/* ── the leaderboards ── */
const LOOKS = [['dawnward', 'tank'], [null, 'mage'], [null, 'healer']].map(([outfit, role]) => ({ outfit, role, colors: null }));
const NAMES = ['Varric', 'Hesper', 'Sunniva', 'Pell', 'Linden', 'Odo', 'Isolde', 'Dunstan', 'Thessaly', 'Petra', 'Anselm', 'Roderic', 'Mirelle', 'Cassian', 'Brenna'];
const placed = (n, name, o = {}) => ({ rank: n, place: n, name, level: 60 - Math.min(n, 40), score: Math.round(9.1e6 / n), ...o });
/** hr_leaderboard's answer for the board asked: the hero stands 148th; no one is on a trade board yet. */
export const board = (b) => ({ ok: true, available: true, board: b.p_board, refreshed_at: new Date(Date.now() - 190000).toISOString(), ...(b.p_board.startsWith('trade:') ? { total: 0, top: [], mine: [] }
  : { total: 2310, top: NAMES.map((n, i) => placed(i + 1, n, i < 3 ? { look: LOOKS[i] } : i === 9 ? { mine: true, slot: 1 } : {})),
    mine: [placed(148, 'Maela', { mine: true, slot: 0, near: [placed(147, 'Merrick', { score: 62000 }), placed(149, 'Osgood', { score: 61000 })], score: 61486 }), placed(10, 'Petra', { mine: true, slot: 1, near: [placed(9, 'Thessaly'), placed(11, 'Anselm')] })] }) });
