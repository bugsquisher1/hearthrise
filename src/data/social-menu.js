// ════════════════════════════════════════════════════════════════════════
// src/data/social-menu.js — THE RIGHT-CLICK MENU'S ENTRIES, AS DATA.
//
// The menu (src/shell/context-menu.js) lists these rows in `order` for a
// target, keeping each row a provider says applies. The menu itself knows no
// system: a row names its provider, the provider (registered by the system that
// owns the verb) answers `when` and `run`. A row with `hidden` ships no button.
//   id        stable entry id
//   label     the button's words; a function of the target when it names it
//   provider  which system's provider owns the entry
//   targets   the target kinds it can apply to (player | monster | crier)
//   ask       an action against another player asks once before it runs (QA pass 16): the question, {name} the target's;
//             the entry's button reads Confirm until the next press runs it, and a closed menu forgets it
// ════════════════════════════════════════════════════════════════════════

/** @typedef {Readonly<{ id: string, label: string | ((target: object) => string), provider: string, targets: readonly string[], ask?: string, hidden?: boolean, order: number }>} MenuEntry */

/** @type {ReadonlyArray<MenuEntry>} */
export const MENU_ENTRIES = Object.freeze([
  Object.freeze({ id: 'inspect', label: 'Inspect', provider: 'inspect', targets: Object.freeze(['player']) }),
  Object.freeze({ id: 'message', label: 'Message', provider: 'whispers', targets: Object.freeze(['player']) }),
  Object.freeze({ id: 'friend-add', label: 'Add friend', provider: 'friends', targets: Object.freeze(['player']) }),
  Object.freeze({ id: 'friend-remove', label: 'Remove friend', provider: 'friends', targets: Object.freeze(['player']), ask: 'Remove {name} from your friends?' }),
  Object.freeze({ id: 'party-invite', label: 'Invite to party', provider: 'party', targets: Object.freeze(['player']) }),
  Object.freeze({ id: 'clan-invite', label: 'Invite to Clan', provider: 'clan', targets: Object.freeze(['player']) }),
  /* One of your own characters (its strip tab) that sits in a party: that character leaves it. */
  Object.freeze({ id: 'party-leave', label: 'Leave Party', provider: 'party', targets: Object.freeze(['player']) }),
  /* A seat of the party this hero leads, in town and in a hunt. */
  Object.freeze({ id: 'party-remove', label: 'Remove from party', provider: 'party', targets: Object.freeze(['player']), ask: 'Remove {name} from the party?' }),
  /* Trade moves gold and items between players: it gets its own server lane and the Security review first. */
  Object.freeze({ id: 'trade', label: 'Trade', provider: 'trade', targets: Object.freeze(['player']), hidden: true }),
  Object.freeze({ id: 'block', label: 'Block', provider: 'blocks', targets: Object.freeze(['player']), ask: 'Block {name}?' }),
  Object.freeze({ id: 'unblock', label: 'Unblock', provider: 'blocks', targets: Object.freeze(['player']) }),
  /* 1326-player-reports.sql: opens the report window on this player, and on the chat line it was pressed on (whispers too). */
  Object.freeze({ id: 'report', label: 'Report', provider: 'reports', targets: Object.freeze(['player']) }),
  /* a Town Crier's or a townsperson's name in Chat (Tyler 2026-12-25): the same switch as Settings, Town Crier */
  Object.freeze({ id: 'crier-mute', label: 'Mute Town Crier', provider: 'crier', targets: Object.freeze(['crier']) }),
  Object.freeze({ id: 'look', label: 'Look', provider: 'look', targets: Object.freeze(['monster']) }),
  /* the creature's page in the Book; the new interface only */
  Object.freeze({ id: 'book', label: 'Open Bestiary', provider: 'look', targets: Object.freeze(['monster']) }),
].map((r, i) => Object.freeze(Object.assign({ order: i }, r))));
