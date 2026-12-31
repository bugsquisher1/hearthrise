// ════════════════════════════════════════════════════════════════════════
// src/shell/menu-providers.js — WHO ANSWERS EACH RIGHT-CLICK ENTRY (the seam).
//
// The one context menu (src/shell/context-menu.js) is handed these providers,
// keyed by the `provider` of each row in src/data/social-menu.js:
//   inspect, whispers, friends, blocks   the account's social side
//                                         (SocialSession.menuProviders)
//   party                                 Invite to party: a stranger by name
//                                         (CharacterSession.inviteByName; the
//                                         first invite makes the party), one of
//                                         this account's own characters by slot
//                                         (party-intents.js inviteOwn: it joins
//                                         at once); Leave party for an own
//                                         character that sits in one
//   look                                  a monster's name, tier and weapon
//                                         weakness, from the bestiary rows; and its page in
//                                         the Book (?ui=iron)
//   crier                                 Mute Town Crier, from a crier's name in
//                                         Chat: the player's switch CRIER_SHOWN
//   trade                                 none yet: the row is hidden until the
//                                         trade lane (its own server work and the
//                                         Security review) ships
// worldTargetOf turns what the World picked under a pointer into a target.
// ════════════════════════════════════════════════════════════════════════
import { MONSTERS } from '../data/monsters.js';
import { OPEN_GROUNDS } from '../data/hunt-grounds.js';
import { targetOf } from './goto.js';
import { uiIron } from '../render/ui-skin.js';
import { WEAPON_WORDS } from '../data/hunt-hud.js';
import { refusalText, refusalWords } from './intent-words.js';
import { t } from '../render/player-text.js';
import { lateImport } from '../utils/late-import.js';
import { monsterName } from './widgets/bits.js';
import { partyMembershipOf, partyPeopleOf, friendRoomOf, bringable } from '../session/party-sections.js';
import { inviteOwn, afterLeave } from '../session/party-intents.js';
import { homeThenInvite } from '../session/party-home.js';
import { setSwitch } from '../session/player-switch.js';
import { huntOf, serverNowOf } from '../session/hunt-sections.js';
import { CRIER_SHOWN } from '../data/play-switches.js';
import { andWords } from '../data/party-words.js';

/* the clan's verbs load on need, by URL, as the alerts' Accept asks for them (widgets/alerts.js CLAN_INTENTS; SITE-10) */
const CLAN_INTENTS = new URL('../session/clan-intents.js', import.meta.url).href + new URL(import.meta.url).search;

/** Invite to Clan, for a clan's leader or an officer (clan-intents.js readRoster leaves the rank on the account's social half): another player, by the name players see. The server decides. */
function clanEntries(ctx) {
  const account = ctx.account, social = account && account.social;
  return { 'clan-invite': {
    when: (tg) => !!social && tg.kind === 'player' && !!tg.name && tg.name !== t('shell.adventurer') && tg.id !== account.userId && (social.clanRole === 'leader' || social.clanRole === 'officer')
      && !(social.blocks && typeof social.blocks.has === 'function' && social.blocks.has(tg.id)),
    run: async (tg) => {
      const r = await lateImport(CLAN_INTENTS).then((m) => m.invite(account, tg.name)).catch(() => ({ ok: false, error: 'network' }));
      return r.ok ? { done: t('shell.invite_sent_to', { name: tg.name }) } : { say: refusalWords(r.error, 'clan') };
    },
  } };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A monster in plain words: what it is, and what hurts it. Pure. */
function lookText(id) {
  const m = MONSTERS[id];
  if (!m) return null;
  const kind = String(m.className || m.family || t('shell.creature')).toLowerCase();
  let s = t(m.boss ? 'shell.a_tier_boss' : 'shell.a_tier', { monster: monsterName(id), tier: Number.isInteger(m.tier) ? m.tier : '?', kind });
  if (m.weaponWeak && WEAPON_WORDS[m.weaponWeak]) s += ' ' + t('shell.weak_to', { weaponwords: WEAPON_WORDS[m.weaponWeak].toLowerCase() });
  /* a weapon type it resists takes a fifth off every hit (combat.js WEAKNESS_BONUS.resist; tests/chat-social.mjs MN-2 holds the words to the row) */
  const resists = (m.weaponResist || []).filter((w) => WEAPON_WORDS[w]).map((w) => WEAPON_WORDS[w].toLowerCase());
  if (resists.length) s += ' ' + t('shell.resists', { weaponwords: andWords(resists) });
  return s;
}

/**
 * The target under a World pick ({ hits: [{ id, ref }] }), top-most first: a
 * unit whose ref names a player (ref.player, stamped from the server's party /
 * town data), else a monster the bestiary knows (ref.monster), else null — the
 * ground opens nothing.
 */
export function worldTargetOf(pick) {
  if (!pick || !Array.isArray(pick.hits)) return null;
  for (const h of pick.hits) {
    const p = h && h.ref && h.ref.player;
    if (p && typeof p.name === 'string' && p.name) {
      return { kind: 'player', id: typeof p.id === 'string' && UUID.test(p.id) ? p.id : null, name: p.name.slice(0, 24), slot: Number.isInteger(p.slot) ? p.slot : null, gm: p.gm === true };
    }
    const mon = h && h.ref && typeof h.ref.monster === 'string' ? h.ref.monster : h && h.id;
    if (MONSTERS[mon]) return { kind: 'monster', id: mon, title: monsterName(mon) };
  }
  return null;
}

/**
 * The party's entries for one shell. A target with this account's id and a slot
 * is one of its OWN characters (the strip's tabs; a sibling the town draws): it
 * is invited by slot and joins at once. Anyone else is invited by the name
 * players see. Which entries show reads the server's party sections only; the
 * server decides every press.
 */
function partyEntries(ctx, cs) {
  const account = ctx.account;
  const social = account && account.social;
  const mine = (tg) => !!tg && tg.kind === 'player' && !!tg.id && !!account && tg.id === account.userId;
  const ownOf = (tg) => (mine(tg) && Number.isInteger(tg.slot) ? ctx.peers().find((o) => o.slot === tg.slot) || null : null);
  /* the seat this hero, the party's leader, can remove `tg` from, or null: another hero of its party, by the server's own people */
  const seatOfTarget = (tg) => {
    const p = cs && tg.kind === 'player' && tg.id ? partyMembershipOf(cs) : null;
    if (!p || !p.isLeader || !Number.isInteger(tg.slot)) return null;
    for (const [seat, who] of partyPeopleOf(cs)) if (who.id === tg.id && who.slot === tg.slot && seat !== p.me) return seat;
    return null;
  };
  return {
    'party-invite': {
      /* Every other player (live v0.2.11: an unnamed "Adventurer" lost the entry because the invite went by
         name); hidden only across a block or for someone already in this party. */
      when: (tg) => {
        if (!cs || tg.kind !== 'player') return false;
        /* an own hero in no party, or in another party of this account's own that is in town (1238: Bring moves it across) */
        if (mine(tg)) { const o = ownOf(tg); return !!o && o !== cs && bringable(o, cs); }
        if (tg.id && UUID.test(tg.id)) {
          if (social && social.blocks && typeof social.blocks.has === 'function' && social.blocks.has(tg.id)) return false;
          for (const p of partyPeopleOf(cs).values()) if (p.id === tg.id && (tg.slot === null || tg.slot === undefined || p.slot === tg.slot)) return false;
          return true;
        }
        return !!tg.name && tg.name !== t('shell.adventurer') && typeof cs.inviteByName === 'function';
      },
      /* A full party shows the entry off, in words, unless this account has seats that step out for a friend (1238-party-join-with.sql):
         a company of four invites a friend, and makes room in town only. */
      off: (tg) => {
        const p = partyMembershipOf(cs);
        if (mine(tg) || !p || !p.full) return null;
        const room = friendRoomOf(account, cs);
        return !room.steppable ? t('shell.party_full') : room.hunting ? t('party.invite_hunting') : null;
      },
      run: async (tg) => {
        if (mine(tg)) {
          const r = await inviteOwn(account, cs, tg.slot);
          return r.ok ? { done: r.pending ? t('party.joins_later', { name: tg.name }) : t('shell.joined_the_party', { name: tg.name }) } : { say: refusalText(r.error === 'already_in_party' ? { ...r, verb: 'party_invite', invitee: tg.name } : r) };
        }
        /* from a hunt too: ONE intent, the server brings the hero home first when the invite needs it and then invites (party-home.js homeThenInvite) */
        const r = await homeThenInvite(account, cs, tg.id && UUID.test(tg.id) ? { id: tg.id, slot: Number.isInteger(tg.slot) ? tg.slot : null } : { name: tg.name });
        if (!r.ok) return { say: refusalText({ ...r, verb: 'party_invite' }) };
        if (r.cameHome) return { done: t('party.invite_from_hunt', { name: tg.name }) };
        if (r.pending) return { done: t('party.invite_coming_home', { name: tg.name }) };
        return { done: roomWords(friendRoomOf(account, cs), tg.name) };
      },
    },
    'party-remove': {
      when: (tg) => seatOfTarget(tg) !== null,
      run: async (tg) => {
        const r = await afterLeave(account, cs, () => cs.kickSeat(seatOfTarget(tg)));
        return r.ok ? { done: t('party.kicked', { name: tg.name }) } : { say: refusalText(r) };
      },
    },
    'party-leave': {
      when: (tg) => { const o = ownOf(tg); return !!o && !!partyMembershipOf(o); },
      run: async (tg) => {
        const o = ownOf(tg);
        if (!o) return { say: refusalText({ error: 'closed' }) };
        const r = await afterLeave(account, o, () => o.leaveParty());
        return r.ok ? { done: t('shell.left_the_party', { name: tg.name }) } : { say: refusalText(r) };
      },
    },
  };
}

/** "Invite sent to Mira. H3 will leave the party when Mira joins. H2 may also leave.": `room` friendRoomOf's. A hero that goes only for a friend's second
    hero may leave, never will (2026-12-27, 27). Pure. */
export function roomWords(room, name) {
  const go = room.names.slice(0, room.sure), may = room.names.slice(room.sure), v = { name, room: andWords(go), more: andWords(may) };
  return !room.names.length ? t('shell.invite_sent_to', { name }) : !go.length ? t('party.invite_room_may', v) : t(may.length ? 'party.invite_room' : 'party.invite_room_one', v);
}

/** The providers for one shell (its character, its account). */
export function menuProvidersOf(ctx) {
  const social = ctx.account && ctx.account.social;
  const cs = ctx.character;
  const own = social ? social.menuProviders() : {};
  return Object.assign({}, own, {
    party: partyEntries(ctx, cs),
    clan: clanEntries(ctx),
    crier: { 'crier-mute': { when: (tg) => tg.kind === 'crier' && !!cs && !!ctx.account, run: () => (setSwitch(ctx.account.characters(), CRIER_SHOWN, false, serverNowOf(cs)) ? { done: t('social.crier_muted') } : { say: refusalText({ error: 'closed' }) }) } },
    look: { look: { when: (tg) => tg.kind === 'monster' && !!MONSTERS[tg.id], run: (tg) => ({ say: lookText(tg.id) }) },
      book: { when: (tg) => uiIron(ctx.doc) && !!MONSTERS[tg.id] && Object.hasOwn(OPEN_GROUNDS, (huntOf(cs) || {}).huntId), run: (tg) => { const page = targetOf({ kind: 'book', tab: 'bestiary', find: tg.id }); ctx.wm.goTo(page.win, page); ctx.refresh(page.win); return { ok: true }; } } },
  });
}
