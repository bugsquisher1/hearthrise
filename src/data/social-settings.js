// ════════════════════════════════════════════════════════════════════════
// src/data/social-settings.js — THE SOCIAL SIDE'S ROWS IN THE SETTINGS REGISTRY.
//
// Spread into SETTINGS by src/data/settings.js (category chat_social, "Chat &
// Social"); the Settings window draws them like any row and holds no logic of
// the social side. A row that needs a panel of its own is an action row that
// OPENS the window owning that panel:
//   chat.crier       the Town Crier's lines and the townsfolk's tips in Chat, shown or muted: a player switch, one for every hero
//   social.blocked   Blocked players: opens Friends, whose block list
//                    (src/shell/windows/block-list.js) lists each block with
//                    Unblock — ONE hr_block_set. Server state (chat_blocks), so
//                    nothing is kept in residue and nothing has a client default.
//   social.discord   Show in Discord, and social.link the Discord account linked to this one: the server's `presence` section says both
//                    (`shown`), and both stand only where it does. How they are sent: src/shell/windows/settings-discord.js.
// ════════════════════════════════════════════════════════════════════════

import { CRIER_SHOWN } from './play-switches.js';

const presenceOf = (ctx) => (ctx && ctx.character && typeof ctx.character.read === 'function' ? ctx.character.read('presence') : null) || {};
/** A yes or no of the server's, null where it has not said. */
const said = (field) => (ctx) => { const v = presenceOf(ctx)[field]; return typeof v === 'boolean' ? v : null; };
export const discordShown = said('discord'), discordLinked = said('discord_linked');

export const SOCIAL_SETTINGS = Object.freeze([
  Object.freeze({
    id: 'chat.crier',
    category: 'chat_social',
    label: 'Town Crier',
    help: 'Shows Town Crier messages in chat. When off, tips from townsfolk are hidden too.',
    type: 'toggle', default: CRIER_SHOWN.defaultOn,
    bind: Object.freeze({ store: 'switch', field: CRIER_SHOWN.field, sw: CRIER_SHOWN }),
  }),
  Object.freeze({
    id: 'social.blocked',
    category: 'chat_social',
    label: 'Blocked players',
    help: 'You don\'t see their chat, and they can\'t message, add or inspect you.',
    type: 'action',
    open: 'friends',
    tab: 'blocked',
  }),
  Object.freeze({
    id: 'social.discord',
    category: 'chat_social',
    label: 'Show in Discord',
    help: 'Lets the Discord bot show your heroes and post their biggest finds, kills and records.',
    type: 'toggle', default: false, scope: 'server', intent: 'discord_show',
    shown: discordShown, visibleWhen: (ctx) => discordShown(ctx) !== null,
  }),
  Object.freeze({
    id: 'social.link',
    category: 'chat_social',
    label: 'Discord Account',
    help: 'Earn roles on the Hearthrise Discord by playing.',
    type: 'action', run: 'discord', scope: 'server', intent: 'discord_code',
    shown: discordLinked, visibleWhen: (ctx) => discordLinked(ctx) !== null,
  }),
]);
