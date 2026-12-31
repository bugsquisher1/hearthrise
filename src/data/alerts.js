// ════════════════════════════════════════════════════════════════════════
// src/data/alerts.js — THE STARTER ALERTS (QoL 7, Tyler 10-18).
//
// Display data only. An alert is one line saying what happened to one of the
// account's characters plus ONE button for the next action, so a player
// running four characters never has to go looking (first principle: never
// make the player repeat a check the game can make). Which kinds a character
// shows is display-only residue (`alerts.off`, src/session/residue.js); an
// alert gates and spends nothing.
//
//   id       stable id; the residue's `off` list names it
//   label    the toggle's words in the command center
//   glyph    a window.HR_GLYPHS key
//   action   what the button does (src/shell/alerts.js NEXT): 'bag' opens the
//            bag, 'restart' sends the restart intent, 'show'
//            switches to the character, 'join' accepts a party invite,
//            'party' opens the Party window, 'chat' the conversation, 'friends' the Friends window, 'training' the Training window,
//            'addspell' puts the new spells on the bar (src/shell/bar-assign.js addMovesOrOpen), 'titles' the Character window's Titles tab, 'book' the Bestiary on the line's creature (src/shell/widgets/iron-slayer.js),
//            'ammo' opens Configure Action on that hero's ammunition (?ui=iron, src/shell/hunt-go.js noShotAlert),
//            'helpbar' opens Configure Action on that hero's slot for an attack that helps the back row (src/shell/back-row-watch.js),
//            'clanboss' opens the Clan window on the Clan Boss (src/shell/clan-boss-news.js),
//            'group' puts the own heroes of the line in one party (src/shell/own-party.js), 'offers' the Market window's Trade tab, 'bless' the Shop on Services (a friend's Bold pick, party-end-lines.js boldPickLine)
//   decline  a second button's words (the invite's Decline), or none
//   share    a Share button's words: the rare find's card (src/shell/share-card.js)
//   button   the button's words
//   merge    the words for this kind's lines of several heroes shown as ONE line ({count} heroes; src/shell/widgets/alerts.js shownAlerts),
//            a text key: four heroes earning one title at once was four lines over the fight (QA pass 16)
//   fadeMs   a line that only says what happened leaves by itself after this long (the panel 2026-10-31: Tamsin's
//            payment was still over the hunt an hour later); one that asks for an answer has none. Faded,
//            closed or lost to a reload, a line of any kind has been told and never comes back (src/shell/alerts.js)
//   replaces a hero's next line of this kind takes the place of its last one (the talent line, src/shell/alerts.js fire)
// ════════════════════════════════════════════════════════════════════════

/** One kind's row: the five fields every kind has, and the optional ones above only where a kind has them.
 * @typedef {Readonly<{id: string, label: string, glyph: string, action: string, button: string,
 *   decline?: string, share?: string, merge?: string, fadeMs?: number, replaces?: boolean}>} AlertKind */

/** @type {readonly AlertKind[]} */
export const ALERT_KINDS = Object.freeze([
  /* share: a second button that makes the find's card (src/shell/share-card.js), a PNG the player copies or saves. */
  /* IT IS SAID ONCE AND GOES (first-hour reviews 2026-12-29: four find cards stood over the fight until each was closed): the find waits in the bag and
     the Hunt Report whether or not the card is pressed. A Signature stands until it is (piece-words.js `stays`). */
  Object.freeze({ id: 'rare', label: 'Rare Drops', glyph: 'uiGem', action: 'bag', button: 'Open Inventory', share: 'Share', fadeMs: 45000 }),
  Object.freeze({ id: 'death', label: 'Deaths', glyph: 'uiSkull', action: 'show', button: 'See the hunt' }),
  /* Only a hero set to end its hunt on empty can run out (the store pays per use otherwise): show that hunt. */
  Object.freeze({ id: 'low', label: 'Low Supplies', glyph: 'uiWarn', action: 'show', button: 'See the hunt', fadeMs: 30000 }),
  Object.freeze({ id: 'ended', label: 'Hunt Ended', glyph: 'uiHourglass', action: 'restart', button: 'Start again' }),
  /* A training session's end (Tyler 2026-11-16: never a hunt's words): its own Start is in the Training window, never the hunt's restart. */
  Object.freeze({ id: 'trained', label: 'Training Ended', glyph: 'uiHourglass', action: 'training', button: 'Open Training' }),
  /* "While you were away" on return (src/shell/away-recap.js, designer 2026-10-22): what the hunt did meanwhile. */
  Object.freeze({ id: 'away', label: 'While Away', glyph: 'uiHourglass', action: 'show', button: 'See the hunt' }),
  /* PARTY_SPEC §1.3: an invite reaches a stranger anywhere in the game, Join / Decline (the server's party_invites). */
  Object.freeze({ id: 'invite', label: 'Party Invitations', glyph: 'uiPeople', action: 'join', button: 'Join', decline: 'Decline' }),
  /* What another player's move did to this hero (2027-02-18-party-truth.sql party_notices): said no, removed it, closed the party, left. */
  Object.freeze({ id: 'party', label: 'Party News', glyph: 'uiPeople', action: 'party', button: 'Open Party', fadeMs: 30000 }),
  /* A friend's stamina running low, and the leader about to take the party somewhere above this hero's level. */
  Object.freeze({ id: 'partywarn', label: 'Party Warnings', glyph: 'uiWarn', action: 'party', button: 'Open Party', fadeMs: 120000 }),
  /* Own heroes out on one ground, each alone (src/shell/own-party.js): up while it is so; Invite all puts them in one party, a close is kept. */
  Object.freeze({ id: 'split', label: 'Heroes Hunting Apart', glyph: 'uiPeople', action: 'group', button: 'Invite all' }),
  /* A back-row hero is cut off and nobody is set to help it (src/shell/back-row-watch.js, Tyler 2026-12-27): said once a hero, on the one that could. */
  Object.freeze({ id: 'backrow', label: 'Cut-Off Heroes', glyph: 'uiWarn', action: 'helpbar', button: 'Configure Action', fadeMs: 120000 }),
  /* Tamsin paid a tally (2026-12-23-tally-tasks.sql): her gold and her pick, once per payment the server made. */
  /* ...ONE LINE FOR THE PARTY (Tyler 2026-12-07: four heroes paid for the Rat King and nothing told him): its lines stand as one, the gold summed;
     it lasts as long as every other news line (copy-tonight QA #7: it stood twice as long, over the next hunt) */
  Object.freeze({ id: 'tally', label: 'Task Rewards', glyph: 'navBounty', action: 'bag', button: 'Open Inventory', fadeMs: 30000, merge: 'tally.paid_heroes' }),
  /* Another hero of this party took a tally task (1177-tally-party.sql tally_party.asks): Take / No thanks, this hero's one answer. It waits. */
  Object.freeze({ id: 'tallyask', label: 'Party Task Offers', glyph: 'navBounty', action: 'tallytake', button: 'Take', decline: 'No thanks', merge: 'tally.ask_heroes' }),
  /* The Weighhouse (market design 2026-10-24): a sale, or goods back in Storage, batched per minute (src/shell/market-watch.js). */
  Object.freeze({ id: 'market', label: 'Weighhouse Sales', glyph: 'navMarket', action: 'market', button: 'Open the market', fadeMs: 30000 }),
  /* A private message or a friend request came in (src/shell/social-watch.js). A request waits for its answer. */
  Object.freeze({ id: 'whisper', label: 'Whispers', glyph: 'uiChat', action: 'chat', button: 'Read it', fadeMs: 30000 }),
  Object.freeze({ id: 'friend', label: 'Friend Requests', glyph: 'navProfile', action: 'friends', button: 'Open Friends' }),
  /* A clan invited this account, or removed it (src/shell/social-watch.js, 1127-clan-nudge.sql; QA pass 15 B: neither told anyone). The invite
     waits for Accept (the ordinary join verb) or Decline (hr_clan_invite_decline, 1129-clan-review-d.sql: that clan can't ask again for
     CLAN_RULES.invite days; Security part D, D-3: there was no way to say no); the removal only says who did it. */
  Object.freeze({ id: 'claninvite', label: 'Clan Invitations', glyph: 'uiPeople', action: 'clanjoin', button: 'Accept', decline: 'Decline' }),
  Object.freeze({ id: 'clan', label: 'Clan News', glyph: 'uiPeople', action: 'clan', button: 'Open Clan', fadeMs: 120000 }),
  /* The clan's boss (src/shell/clan-boss-news.js): called, an attack Broken, fallen, the Spoils open. */
  Object.freeze({ id: 'clanboss', label: 'Clan Boss', glyph: 'uiPeople', action: 'clanboss', button: 'Open Clan Boss', fadeMs: 120000 }),
  /* A Weighhouse offer made to this account (src/shell/offer-watch.js, 1095-offer-nudge.sql). It waits for Take or Decline. */
  Object.freeze({ id: 'offer', label: 'Trade Offers', glyph: 'navMarket', action: 'offers', button: 'Open Trade' }),
  /* A level-up unlocked a spell for the weapon worn (src/shell/spell-news.js, Tyler 2026-11-16: "just dont overwhelm the screen
     with it"): Add to bar puts it in the first empty slot, or opens Hunt prep when the bar is full. It fades unanswered. */
  Object.freeze({ id: 'spell', label: 'New Spells', glyph: 'uiSpark', action: 'addspell', button: 'Add to bar', fadeMs: 30000 }),
  /* "Spend as suggested" placed points at a level-up (src/shell/talent-news.js; fast-forward playtest 2026-12-06: it spent with no word). ONE LINE
     FOR THE PARTY (02-architecture.md 8b.4: a party Level stacked four toasts, and a hero's next Level a second one): its lines stand as one,
     and a hero's next Level REPLACES its last line (`replaces`; re-read 2026-12-11: the Level 5 line stood at Level 10) */
  Object.freeze({ id: 'talent', label: 'Talent Points', glyph: 'uiSpark', action: 'talents', button: 'View Talents', fadeMs: 30000, merge: 'talents.auto_spent_heroes', replaces: true }),
  /* A bench run watched in town finished on its own (src/shell/town-news.js; QA audit 2026-11-18 A17: "Fuel all" ended with no word). */
  Object.freeze({ id: 'work', label: 'Job Done', glyph: 'uiHourglass', action: 'bag', button: 'Open Inventory', fadeMs: 30000 }),
  /* An Equip pressed in a hunt that the hunt's end came before (town-news.js notWornWatch, review 2026-12-23 H88): the item is back in the bag. */
  Object.freeze({ id: 'notworn', label: 'Items Not Equipped', glyph: 'uiShield', action: 'bag', button: 'Open Inventory', fadeMs: 120000, merge: 'bag.not_worn_heroes' }),
  /* Crops stand ready on the account's field (src/shell/farm-news.js; new-player test 2026-12-22: only the Farm window said so). */
  Object.freeze({ id: 'crops', label: 'Crops Ready', glyph: 'uiSprout', action: 'farm', button: 'Open Farm', fadeMs: 30000 }),
  /* A title earned and not claimed (town-news.js; A24: titles unlocked with nobody told): Character on its Titles tab. */
  Object.freeze({ id: 'title', label: 'Titles earned', glyph: 'navCharacter', action: 'titles', button: 'Open Titles', fadeMs: 120000, merge: 'heroes.title_ready_heroes' }),
  /* The game was updated since this account last played (src/shell/release-news.js): once a release. */
  Object.freeze({ id: 'release', label: 'Game Updates', glyph: 'uiQuests', action: 'notes', button: 'View Patch Notes', fadeMs: 120000 }),
  /* A Game Master took a hero's name back (town-news.js renameNewsOf, 1325-mod-force-rename-heroes.sql): the Characters window on it. It waits. */
  Object.freeze({ id: 'rename', label: 'Name resets', glyph: 'navProfile', action: 'rename', button: 'Choose a name' }),
]);

export const ALERT_INDEX = Object.freeze(Object.fromEntries(ALERT_KINDS.map((k) => [k.id, k])));

/** How many alerts the widget keeps on screen at once (newest first). */
export const ALERTS_SHOWN = 4;
