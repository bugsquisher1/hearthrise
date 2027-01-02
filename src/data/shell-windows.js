// ════════════════════════════════════════════════════════════════════════
// src/data/shell-windows.js — THE WORLD SHELL'S WINDOW CATALOGUE.
//
// One row per window (docs/design/WORLD_SHELL.md §4). A window is this row plus
// a renderer of the same id in src/shell/renderers.js; tests/shell-renderers.mjs
// fails the build when either half is missing. The launcher row, the shortcut
// keys and the dock widths are all read from here, so nothing about a window is
// typed twice.
//
//   id       stable id; the renderer key and the [data-hs-win] attribute
//   label    the title and the launcher tooltip
//   key      KeyboardEvent.key, lower-cased ('b', 'enter'); unique. Digits 1-0
//            belong to the action bar and are refused by the window manager.
//            null: a modal only the game opens (the play cap's popup)
//   glyph    a window.HR_GLYPHS key (src/data/glyphs.js)
//   width    docked width on desktop, CSS px (the phone uses one sheet width)
//   size     's' | 'c' | 'm' | 'r' | 'w' | 'l': the width under the new interface's switch (?ui=iron; src/shell/window-manager.js IRON_SIZES)
//   ironWidth   its own width there, where the class's compact one cannot hold it (the Inventory: the worn set beside eight sockets)
//   bigWidth    an L window's width there on a World of 2300 px or more, where its page is drawn larger (Hunts)
//   shortWidth  its width there on a small or short World, where it stands in more columns and less height (Training), or stops short of the dock (Heroes, Party)
//   keepsPlace  true: there the player drags it by its body, docks it left or right, and finds it where it was left (src/shell/iron-place.js)
//   object   the frame's object variant (ART_DIRECTION §6): plain | satchel | doll | ledger | deed | book
//   launcher false keeps a window off the icon row (reached from another window)
//   group    a LAUNCHER_GROUPS id: the row's icon lives in that group's menu, one press under the group's own icon (launcher.js)
//   escape   true on at most one row: Esc with nothing open opens it (Settings)
//   home     'bl': opens floating at the World's bottom-left, never docked (window-manager.js)
//   startsOpen the residue field of a player switch (src/session/player-switch.js, default on): a home row the desktop
//            opens as the shell mounts while that switch is on; the player's own close turns it off and an open turns it
//            back on, one pick for every hero (window-manager.js openAtStart, keep). The phone opens nothing at start
//   typing   true: a window opened to type in (Chat). An open by a press hands its field the caret (takeCaret); its key
//            while it is open hands the caret back instead of closing it; the open at start leaves the caret alone
//   resizable true: a grip resizes it, the size kept per character (src/shell/window-sizes.js)
//   ironHelp    its help line there, where the new window is another one (Hunt prep: Loadouts)
//   ironBox  under ?ui=iron, a resizable row's starting and smallest size: [w, h, min w, min h] (Chat: windows/chat-iron.js)
//   height   the starting height of a home or resizable row, CSS px
//   share    the most of the World's width a home row takes until the player sizes it (QA pass 13: at 1280x720 Chat stood on half the hero)
//   tabKeys  { letter: tab }: more shortcuts, each opening this window on that tab (window-manager.js openTab)
//   title   the frame's words when they are not the label (the Market's "The Weighhouse")
//   gm       true: shown only when the server's `gm` section says so (launcher.js, characters.js)
//   section  a section key: shown only while the server sends that section for the hero on screen (launcher.js
//            rowOffered, the icon row, a place's tap); hidden, it never opens
//   place    'town': a window of a place in town (a counter, a board, a yard). Going Home closes it (live audit 2026-12-07:
//            the Shop stayed open and usable over the house; src/shell/window-manager.js leavingFor)
//   orElse   with `section`: while the server hides it, a tap in the world that names it opens this window instead
//   menuTabs [{ tab, label, glyph }]: more lines in its group's menu, right under its own, each opening this window on that tab
//            (launcher.js groupHtml, launcher-menu.js actMenu); offered with the row, so a `section` row's lines go with it
//   help     the text row of the window's one help line, behind the header's ? (src/data/text/windows.js)
//   helpKeys [text ids]: the window's keys, listed under its help line behind the same ? (never on a touch screen),
//            one hint a row read as "<key> to <what it does>" (window-head.js keysHtml)
//
// THE COEXISTENCE TABLE (UX flow audit 2026-11-11, src/shell/window-manager.js): which windows stay open together. Since
// Tyler 2026-12-20 ("opening windows is cluttering") ONE window is open at a time; only a `beside` pair shares the screen.
//   beside   [ids]: windows that dock side by side past the dock's 60% (the bag and the window a bag task needs:
//            Storage, the Shop, Character), so at 1440 neither closes the other
//   interrupts true: the game opens it by itself, so shutting it gives back the windows it took the place of
//   over     true: wider than the dock (Hunts, Hunt prep), it lies over the docked windows and closes none
//   rise     true: in town it rises over the bottom bar whenever its content needs more than the dock leaves, at any
//            screen height (window-fit.js; any other window rises only on a short World, window-manager.js DOCK_ROOM_PX)
//   ironRise true: the same under the new interface's switch alone (Character: its six tabs keep one height, which a 768 px
//            screen has only over the bar). An L window rises there without it
//   inside   id: on a computer its door stands in that window and its line leaves the Places menu (src/shell/inside.js)
//   pageOf   [ids]: opened by a press inside one of these windows, it opens as a PAGE of it with Back, never a
//            second window on top (Monster facts in Hunts, Configure action in Hunt prep)
//
// The rest of the spec's catalogue (Bestiary L) lands
// with its renderer: a launcher never opens a window that does not exist yet
// (§1). Chat opens on Global (or the tab it showed last).
//
// Tyler's first playtest (10-18) shaped the row: Hunts comes first (going
// hunting must be obvious from the first minute; a hunt's door in the World
// opens it too); the bag and the gear are ONE Inventory window (the paper doll
// beside the item grid); the skills are two windows, combat and the rest, so
// neither scrolls; Storage is reachable anywhere; and finding an item is the
// search inside Inventory and Storage, not a window of its own.
// ════════════════════════════════════════════════════════════════════════

import { TOWN_NAME } from './world/town/plan.js';

/* THE TOP BAR'S GROUPS (Tyler 2026-11-16: "Our top menu bar is starting to get long again ... It's getting a bit overwhelming").
   The row had grown back to 19 icons (WORLD_SHELL.md §1 started at 8), so the windows a player opens now and then sit one press
   under a group's icon, in the order listed here: the places in town, the people, and the system menu. Every window keeps its key,
   so a group costs a key player nothing and a mouse player one press. A phone shows the same groups, each menu a slide-out sheet.
   A group's icon stands in the row where its first member's would. */
/* THE ACCOUNT'S PRESSES (02-architecture.md 8b.4, lane/ux-first-screen-2: "Character list and Sign out move into Menu. They sat beside the
   hero's name as links"): the Menu's last lines on every screen, each the app's own press (`app`: its data-app, src/app/boot.js), never a
   window. `text` names the player text row of its label. */
export const MENU_ACCOUNT = Object.freeze([
  Object.freeze({ app: 'characters', text: 'heroes.character_list', iron: 'heroes.hero_list', glyph: 'uiPeople' }),
  Object.freeze({ app: 'sign-out', text: 'controls.sign_out', iron: 'account.sign_out', glyph: 'uiDoor' }),
]);

export const LAUNCHER_GROUPS = Object.freeze([
  Object.freeze({ id: 'town', label: 'Places', glyph: 'uiCastle' }),
  Object.freeze({ id: 'social', label: 'Social', glyph: 'uiPeople' }),
  Object.freeze({ id: 'menu', label: 'Menu', glyph: 'navMore', account: MENU_ACCOUNT }),
]);

export const SHELL_WINDOWS = Object.freeze([
  Object.freeze({ id: 'hunts', size: 'l', bigWidth: 2160, roomWidth: 1872, label: 'Hunts', named: true, key: 'h', glyph: 'uiMap', width: 960, object: 'plain', over: true, help: 'windows.help_hunts', ironHelp: 'windows.help_hunts_iron' }),
  Object.freeze({ id: 'inventory', size: 'm', ironWidth: 880, besideWidth: Object.freeze({ id: 'storage', w: 472 }), keepsPlace: true, label: 'Inventory', named: true, key: 'b', glyph: 'navInventory', width: 560, object: 'satchel', help: 'windows.help_inventory',
    helpKeys: Object.freeze(['bag.key_search', 'bag.key_move', 'bag.key_use', 'bag.key_select', 'bag.key_range', 'bag.key_all', 'bag.key_clear',
      'bag.key_sell', 'bag.key_lock']),
    beside: Object.freeze(['storage', 'shop', 'character']) }),
  Object.freeze({ id: 'character', size: 'm', ironWidth: 940, ironRise: true, label: 'Character', named: true, key: 'c', glyph: 'navCharacter', width: 560, object: 'ledger' }),
  /* THE TALENTS (owner approved 2026-12-23): three Roads a weapon type and the Hearth, with the picked talent beside them. Offered only while the
     server sends the `talents` section. Every letter is a window's or WASD's and the top bar holds 8 presses (tests/top-bar.mjs TB-1), so the
     Character window's Talents tab opens it, not an icon of its own; under ?ui=iron the dock has one. It rises over the bar in town. */
  Object.freeze({ id: 'talents', size: 'l', ironWidth: 1104, label: 'Talents', key: null, noShortcut: true, launcher: false, section: 'talents', glyph: 'uiStar', width: 1000,
    object: 'plain', over: true, help: 'windows.help_talents' }),
  /* The band says "Skills" (UI audit 2026-11-18: "Gathering and crafting" took two lines beside Back, ?, the key and Close, and the
     window can't be wider: it docks beside Party, 440, inside 60% of a 1440 World, tests/shell-core.mjs W18). Its two sections
     name the rest; the icon row keeps the full label. */
  /* WORK IS FOUND (lane/work-discovery, blind audit 2026-12-07: nobody found town work in 85 minutes behind an unlabeled pick): its icon
     carries its name (`named`), and the Places menu lists it too (`menuToo`, a second door launcher.js draws; the row's icon stays the one TB-1 counts). */
  /* size l (Work build 2026-12-22): under ?ui=iron the board is the rack, the picked job's order and the Start, a whole board like the
     Market; an M window stops above the dock, which at 1366x768 left it 431 px with the Start below the fold.
     No ironWidth (Tyler 2026-12-26): over a hunt only the sides have room, so it takes the L width and lays the order beside the job (iron-work.css) */
  Object.freeze({ id: 'skills-trade', size: 'l', label: 'Work', title: 'Work', named: true, menuToo: 'town', key: 'g', glyph: 'uiPickaxe', width: 760, object: 'ledger', over: true, help: 'windows.help_skills' }),
  /* Services (stamina, Blessings) is the Shop's third tab (Tyler 2026-10-25: "Lets move services to the 'shop' menu"):
     its old key R opens the Shop on it. No ironWidth (Tyler 2026-12-26, as Work): over a hunt only the sides have room, so the shelves take it (iron-shop.css) */
  Object.freeze({ id: 'shop', size: 'l', place: 'town', label: 'Shop', key: 'v', group: 'town', glyph: 'navStore', width: 480, object: 'ledger', help: 'windows.help_shop', tabKeys: Object.freeze({ r: 'services' }) }),
  /* The Weighhouse (market design 2026-10-24): one window with four tabs, for every hero, hunting or not. */
  Object.freeze({ id: 'market', size: 'l', ironWidth: 1420, place: 'town', label: 'Market', title: 'The Weighhouse', key: 'm', group: 'town', glyph: 'navMarket', width: 820, object: 'ledger' }),
  /* Two containers side by side (UI audit 2026-11-18 #4): six pockets a row in each at 1280 and up, and still beside the bag (560) at 1280 (W18). */
  Object.freeze({ id: 'storage', size: 'c', roomWidth: 880, label: 'Storage', key: 't', group: 'town', glyph: 'uiChest', width: 660, object: 'satchel', help: 'windows.help_storage' }),
  /* Tamsin's tally (2026-12-23-tally-tasks.sql): kill tasks counted by the server, paid in town. Her board on the
     Common opens it too (src/data/world/stations.js TAP_OPENS), and so does the HUD's tally. */
  Object.freeze({ id: 'tally', size: 's', place: 'town', label: 'Tamsin\'s Tally', key: 'q', group: 'town', glyph: 'navBounty', width: 460, ironWidth: 1016, ironRise: true, object: 'ledger' }),
  /* What gold buys in town (Tyler 2026-11-04; the designer's gold sinks section): Hearth powders, a round at the Tavern, later the Town Works. X is its shortcut (every
     other letter is taken and WASD walks; You died gave X up, a popup only the game opens). The Tavern on the map opens it on Round. Its label is the city's name, read from the one place it lives.
     Its glyph is the Hearth's fire: the castle is the Town group's own (LAUNCHER_GROUPS). */
  Object.freeze({ id: 'havora', size: 'l', ironWidth: 1240, place: 'town', label: TOWN_NAME, key: null, noShortcut: true, group: 'town', inside: 'hearth', pageOf: Object.freeze(['hearth']), glyph: 'uiFire', width: 420, object: 'ledger' }),
  /* THE HEARTH PANEL, the company's Inner Flame (21-flame-temper-imbue-loot.md section 1.5; lane/cloud-company-flame): its Level, height, Rare
     chance, Burn and the stoke rule. Shown only while the server sends the `flame` section (the inner_flame switch); the Hearth's stands
     open it (src/data/world/stations.js), and while it is dark they open the bag, as before. No key: every letter is taken. */
  Object.freeze({ id: 'hearth', size: 'l', ironWidth: 1240, place: 'town', label: 'Great Hearth', title: 'The Great Hearth', key: 'x', group: 'town', section: 'flame', orElse: 'inventory', pageOf: Object.freeze(['havora']),
    glyph: 'uiFlame', width: 400, object: 'ledger' }),
  /* The farm plots (P1 2026-10-22: no client door to farming). Per hero: each hero has its own plots on the server. */
  Object.freeze({ id: 'farm', size: 'l', ironWidth: 1240, label: 'Farm', key: 'j', group: 'town', glyph: 'uiSprout', width: 440, object: 'plain' }),
  /* Lane S2: stamina refills, blessings and the character's name, each priced by the server. */
  /* The account's one house (Tyler 2026-10-15): the property, its rooms and the storage chests, bought from any character. */
  Object.freeze({ id: 'house', size: 'l', ironWidth: 1240, label: 'House', key: 'e', group: 'town', glyph: 'navHouse', width: 480, object: 'deed' }),
  /* Combat training (the designer's "2026-11-13 Combat training spec"): one combat skill for gold by the hour at the yard, or free
     on the house dummy. Shown only while the server sends the `training` section; the yard's dummies open it, and while it is
     hidden the yard opens Hunts, as before. No letter: the yard and the icon open it. */
  Object.freeze({ id: 'training', size: 'm', ironWidth: 912, shortWidth: 1280, place: 'town', label: 'Training', title: 'Training Yard', key: null, noShortcut: true, group: 'town', inside: 'skills-trade', section: 'training', orElse: 'hunts',
    glyph: 'uiSword', width: 420, object: 'ledger' }),
  /* The Burning Tower (Tyler 2026-11-14; the board's "2026-11-14 The Burning Tower"): the climb's start floors, this week's keys and the Hearth
     Chest, one window. Shown only while the server sends the `tower` section (the burning_tower switch); the Great Hearth's tap opens it
     (src/data/world/stations.js), so does the Havora window's Hearth tab, and so does its line in the Places menu (QA gate 2026-11-17: the
     Hearth click was its only door); while it is hidden the Hearth opens the bag, as before, and the Places menu has no line for it. */
  /* No `rise` (QA pass 11: at 1440x900 it lay over half the action bar): the door's boxes stand side by side under the tower and its column
     (tower.css), so at 1440x900 the rules and the door both read whole above the bar; on a short World it rises as any window does */
  /* `menuTabs` (QA audit 2026-11-18 N2: the Hearth Chest was reached only through Burning Tower, then Chest): its own line in the Places menu,
     opening the window on its Chest tab */
  Object.freeze({ id: 'tower', place: 'town', label: 'Burning Tower', title: 'The Burning Tower', key: null, noShortcut: true, group: 'town', inside: 'hunts', section: 'tower', orElse: 'inventory',
    glyph: 'uiFlame', size: 'm', ironWidth: 880, width: 660, object: 'ledger', menuTabs: Object.freeze([Object.freeze({ tab: 'chest', label: 'Hearth Chest', glyph: 'uiKey' })]) }),
  /* THE ARENA (Tyler 2026-12-26: "LETS GET THE PVP ARENA IN ASAP"): four heroes in loaned gear against saved parties, nothing at stake. Shown only while the
     server sends the `arena` section (its switch). Not a place of the town: a hero on a hunt may fight, since the arena reads names and looks alone. */
  Object.freeze({ id: 'arena', size: 'l', ironWidth: 1180, label: 'Arena', key: null, noShortcut: true, group: 'town', inside: 'hunts', section: 'arena', glyph: 'uiTrophy', width: 960, object: 'plain', over: true }),
  /* The setup builder (Tyler 2026-11-11): the setups column beside the HUD's own 2 x 10 slot grid, so it is as wide as Hunts. No icon of its
     own since the bar's groups (2026-11-16): the door beside the bar's setup name opens it (action-bar.js, drawn from this row: the
     glyph, the name, the key), so does Hunt prep under a ground's Go as, and P. Its glyph is a written plan (Tyler 2026-11-17: the
     tick it had read as a confirm, and nobody found Hunt prep behind it). It rises over the bar in town when it needs the room (Coordinator
     review 2026-11-17: at 1518x845 the dock left it 526 px and its bar's slots 11-20 ran under Close and Save; the bar it edits is this). */
  /* HUNT PREPARATION (owner 2026-12-24, layout 1: "it's not clear who i'm viewing"): every hero of the party side by side, and the hunt's Start. A page of
     Hunts from its Preparation press, a window of its own from the Party (src/shell/windows/hunt-ready.js). */
  Object.freeze({ id: 'hunt-ready', size: 'l', label: 'Hunt Preparation', key: null, noShortcut: true, launcher: false, glyph: 'uiMap', width: 960, object: 'plain', rise: true, over: true, pageOf: Object.freeze(['hunts']) }),
  Object.freeze({ id: 'hunt-prep', size: 'm', label: 'Hunt prep', key: 'p', launcher: false, glyph: 'uiQuests', width: 1040, ironWidth: 800, object: 'plain', over: true, rise: true, help: 'windows.help_prep', ironHelp: 'windows.help_loadouts' }),
  /* Week plan step 16 + QoL 3: the party, and every open character on one screen (opened from the
     character strip's "All characters", so it takes no launcher icon). */
  Object.freeze({ id: 'hunt-party', size: 'm', label: 'Party', key: 'y', group: 'social', glyph: 'uiBanner', width: 440, ironWidth: 1040, shortWidth: 976, object: 'plain' }),
  /* RECRUIT HEROES (?ui=iron; owner-approved prototype 2026-12-22): the recruit press with each hero's weapon and name (src/shell/windows/recruit.js). Every
     recruit door opens it under the new interface (src/shell/goto.js `recruits`); today's stands in All characters. */
  Object.freeze({ id: 'recruit', label: 'Recruit Heroes', key: null, noShortcut: true, glyph: 'uiPeople', width: 960, object: 'ledger', launcher: false, modal: true }),
  /* ALL HEROES (?ui=iron; owner-approved 2026-12-23): the full screen Inventory, every hero's bag at once (src/shell/windows/all-heroes/index.js). `full`: it takes
     the whole World, the one window the owner's rule "windows over the world, never full-screen" lets do so. The Inventory's All Heroes press opens it, on computers. */
  Object.freeze({ id: 'all-heroes', label: 'All Heroes', key: null, noShortcut: true, glyph: 'uiPeople', width: 1280, object: 'ledger', launcher: false, modal: true, full: true }),
  /* THE CACHE (?ui=iron; owner-approved prototype 2026-12-22; 1438-ground-caches.sql): a ground's sealed cache, its price and its three rewards
     (src/shell/windows/cache.js). The bag's Open leads here under the new interface; today's panel stands under the picked line. */
  Object.freeze({ id: 'cache', label: 'Cache', key: null, noShortcut: true, glyph: 'uiChest', width: 760, object: 'ledger', launcher: false, modal: true }),
  Object.freeze({ id: 'characters', size: 'l', ironWidth: 1040, shortWidth: 976, label: 'Heroes', key: 'o', glyph: 'navProfile', width: 460, object: 'ledger', launcher: false }),
  /* UI audit 2026-11-18 #2, Tyler 2026-12-07: the return is ONE centred card (src/shell/windows/away.js opens it from the alert centre's away lines) */
  Object.freeze({ id: 'away', size: 'm', label: 'Offline Progress', key: null, noShortcut: true, glyph: 'uiHourglass', width: 460, object: 'ledger', launcher: false, modal: true }),
  /* No `rise` on this card or the away card (v0.2.141 gate and QA pass 10: at 1440x900 each lay over the action bar): the result leads and the presses' foot is sticky, so the card reads
     from the top and its presses stay in view while it scrolls above the bar; on a short World (UI audit 2026-11-18 #1: 404 px of a 1,194 px
     card) it rises as any window does (window-fit.js, DOCK_ROOM_PX); 460 as the away card, so its foot's presses keep one row (AW-95, 2026-12-21:
     Next, Hunt again and Open Inventory wrapped at 420 and pushed the first find under the foot at 1366x768) */
  Object.freeze({ id: 'hunt-summary', size: 'r', interrupts: true, label: 'Hunt summary', key: 'l', glyph: 'uiCheck', width: 460, object: 'ledger', launcher: false }),
  Object.freeze({ id: 'hud', label: 'HUD Layout', key: 'u', glyph: 'uiSettings', width: 410, size: 's', ironWidth: 480, object: 'plain', launcher: false }),
  /* One bar slot: what it does and when (opened by a press on a bar slot, in town or in a hunt). */
  Object.freeze({ id: 'configure-action', label: 'Configure Action', key: 'k', glyph: 'uiTarget', width: 880, object: 'plain', launcher: false, modal: true, help: 'windows.help_configure',
    pageOf: Object.freeze(['hunt-prep']) }),
  /* Tyler 2026-10-19: a death opens a centred popup (src/shell/death-popup.js opens it; its key shows the last death). */
  Object.freeze({ id: 'death', label: 'Defeated', key: null, glyph: 'uiSkull', width: 420, object: 'ledger', launcher: false, modal: true }),
  /* THE CHRISTMAS GIFT (owner 2026-12-25): a thank you and one of three skins to pick, opened once in town (windows/gift.js); the Outfit tab opens it after */
  Object.freeze({ id: 'gift', label: 'Merry Christmas!', key: null, noShortcut: true, glyph: 'uiChest', width: 680, object: 'ledger', launcher: false, modal: true }),
  /* Tyler 2026-11-01: the play cap's refusal opens a centered popup (windows/play-cap.js). It has nothing to say until the server refuses a start, so no key. */
  Object.freeze({ id: 'play-cap', label: 'Hero Limit Reached', key: null, glyph: 'uiWarn', width: 420, object: 'plain', launcher: false, modal: true }),
  /* Tyler 2026-11-14: after a hero's first Krell kill, Ellie and Venn ask it to pick a side (windows/faction-join.js opens it once; the
     Character window's Faction tab offers it again). Shown only while the server sends the `factions` section (its switch). */
  Object.freeze({ id: 'faction-join', label: 'Choose a Side', key: null, noShortcut: true, section: 'factions', glyph: 'uiFlame', width: 640, size: 'm', ironWidth: 1240, object: 'ledger', launcher: false, modal: true }),
  /* Tyler 2026-10-22: "Chat window: resizable, opens by default at the bottom-left". It opens floating there (never docked) as the
     shell mounts on desktop (`startsOpen`, lane/a-chat-opens: a new account found only the online count there) once the player has opened
     it, until they close it, and the player resizes it (both kept in the residue). CHAT STARTS SMALL (02-architecture.md 8b.4, lane/ux-first-
     screen-2: full size it covered a quarter of the town with "No messages yet"): `peek` is its small form, the HUD widget of its last two
     lines (src/shell/widgets/chat-peek.js), which a new account starts with; a press on it opens the window. Enter on it open starts a line rather than closing it (`typing`).
     `besideCoach`: the coach's card stays up while it is open (played 2026-11-10: Chat is the window a new player leaves open, and with it open
     the screen said nothing at the minute the designer would have quit). It sits in the far corner from the card; a phone's sheet takes the
     right half and the card the left. */
  Object.freeze({ id: 'chat', label: 'Chat', key: 'enter', group: 'social', glyph: 'uiChat', width: 400, height: 280, home: 'bl', resizable: true, object: 'plain', besideCoach: true,
    startsOpen: 'chatOpen', peek: 'chat-peek', typing: true, share: 0.281, ironBox: Object.freeze([380, 196, 320, 130]) }),
  /* The social side (2026-10-18): friends, and a read-only look at another player's worn gear
     (opened from the player menu, so it takes no launcher icon). */
  Object.freeze({ id: 'friends', size: 'm', label: 'Friends', key: 'n', group: 'social', glyph: 'navProfile', width: 380, ironWidth: 860, object: 'ledger' }),
  /* THE CLAN (lane/c-social, FB-12; 25-3, 25-6, 25-7): find one, found one, or see yours (src/shell/windows/clan.js). Every letter is taken. */
  Object.freeze({ id: 'clan', size: 'm', label: 'Clan', key: null, noShortcut: true, group: 'social', glyph: 'uiBanner', width: 420, ironWidth: 840, object: 'ledger' }),
  /* Leaderboards (lane/b-leaderboards, 2026-10-31; named by Tyler 2026-11-01): Havora's heroes in order, one board at a
     time, every place and number the server's (src/data/honor-roll.js names the boards). */
  Object.freeze({ id: 'honor', size: 'm', label: 'Leaderboards', key: 'z', group: 'social', glyph: 'uiTrophy', width: 440, ironWidth: 860, object: 'book' }),
  /* BOSS TRIALS (3281-boss-trials.sql; src/data/trials.js): one hero against the week's boss, three boards. No icon and no key: Leaderboards shows its press
     once the server answers for it (its switch, boss_trials). */
  Object.freeze({ id: 'trials', size: 'l', label: 'Boss Trials', key: null, noShortcut: true, launcher: false, glyph: 'uiTrophy', width: 460, ironWidth: 1114, object: 'book' }),
  /* beside Character: another hero's gear read against your own (one window at a time, Tyler 2026-12-20) */
  Object.freeze({ id: 'inspect', size: 'm', label: 'Inspect', key: 'i', glyph: 'navCharacter', width: 340, ironWidth: 860, object: 'doll', launcher: false, beside: Object.freeze(['character']) }),
  /* REPORT A PLAYER (1326-player-reports.sql): opened by the player menu's Report on a name, so no icon and no key. */
  Object.freeze({ id: 'report-player', label: 'Report Player', key: null, noShortcut: true, launcher: false, glyph: 'uiWarn', width: 360, size: 's', ironWidth: 440, object: 'plain' }),
  /* THE BOOK (the wiki, work ledger item 9, Tyler: public formulas; and the Chronicle, Tyler 2026-11-16 "Yeah build the chronicle"): the story
     so far as this hero has lived it, then skills, grounds and formulas generated from the data rows and the engine's own functions
     (src/shell/wiki-model.js), so it can never disagree with a hunt. Every letter is taken, so its key is the slash. The bar's groups made room
     for its icon; Settings, Help opens it too (src/data/settings.js). The Chronicle is its first tab (src/shell/windows/wiki.js). */
  Object.freeze({ id: 'wiki', size: 'l', label: 'Book', named: true, key: '/', glyph: 'uiBook', width: 620, object: 'book', help: 'windows.help_wiki' }),
  Object.freeze({ id: 'settings', size: 'm', ironWidth: 880, label: 'Settings', key: 'escape', group: 'menu', glyph: 'uiSettings', width: 540, object: 'plain', escape: true }),
  /* A player's problem report, straight to the team through the bug-report bridge (also in Settings, Help: a phone's way in). */
  Object.freeze({ id: 'report', label: 'Report a Problem', key: 'f', group: 'menu', glyph: 'uiWarn', width: 420, object: 'plain' }),
  /* The newest release's notes (week audit 101: hero select alone had them). No key: every letter is taken; the Menu and the update's alert open it. */
  /* a new account's quests (src/data/quests.js): the Menu row shows while the server sends them */
  Object.freeze({ id: 'quests', label: 'Quests', key: null, noShortcut: true, group: 'menu', section: 'quests', glyph: 'navBounty', width: 460, size: 'm', ironWidth: 880, object: 'plain' }),
  /* THE PREMIUM DAILY REWARD (Tyler 2026-12-29): on the menu once the server sends the `daily` section, so switched off, or without Premium, nobody sees it */
  Object.freeze({ id: 'daily', label: 'Daily Reward', key: null, noShortcut: true, group: 'menu', section: 'daily', glyph: 'uiChest', width: 540, size: 'm', ironWidth: 760, object: 'plain' }),
  Object.freeze({ id: 'patch-notes', label: 'Patch Notes', key: null, noShortcut: true, group: 'menu', glyph: 'uiQuests', width: 460, size: 's', ironWidth: 640, object: 'plain' }),
  /* Who made the icons, fonts and libraries (src/data/credits.js; the icons' CC BY 3.0 asks for it). Settings, Help opens it: no key, no icon. */
  Object.freeze({ id: 'credits', label: 'Credits', key: null, noShortcut: true, launcher: false, glyph: 'uiBook', width: 460, size: 's', ironWidth: 620, object: 'plain' }),
  /* YOUR ACCOUNT (1322-account-privacy.sql): a copy of your data, and Delete account. Reached only from Settings, Account, as its page. */
  Object.freeze({ id: 'account', label: 'Account', key: null, noShortcut: true, launcher: false, glyph: 'uiSettings', width: 460, size: 's', ironWidth: 640, object: 'plain',
    pageOf: Object.freeze(['settings']) }),
  /* SHARE PLAN (lane/wn-sh SH, 20-v030 band 5): this hero's plan and Roads build as a code, and a friend's code read into this hero's own
     plan editor (src/shell/windows/plan-share.js). No key: every letter is taken; the Menu is the way in. */
  Object.freeze({ id: 'plan-share', label: 'Share Plan', key: null, noShortcut: true, group: 'menu', glyph: 'uiQuests', width: 460, size: 's', ironWidth: 580, object: 'ledger' }),
  /* One monster's facts, a page of the encyclopedia (Tyler 2026-11-09: every monster's stats are visible). A creature on a hunt's page opens it
     (src/shell/goto.js), so it has no icon and no key. It opens at the bottom-left, beside the Hunts window it was opened from: docked, it would close it. */
  Object.freeze({ id: 'monster', size: 'm', label: 'Bestiary', key: null, noShortcut: true, launcher: false, glyph: 'uiBook', width: 420, height: 560, home: 'bl', object: 'book',
    pageOf: Object.freeze(['hunts']) }),
  /* The owner's tools (2027-03-13-gm-tools.sql). No key: nobody else's keyboard reaches an empty window; the icon is the way in. */
  Object.freeze({ id: 'game-master', size: 'l', label: 'Game Master', key: null, group: 'menu', gm: true, glyph: 'uiTarget', width: 520, object: 'ledger' }),
]);
