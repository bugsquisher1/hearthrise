// ════════════════════════════════════════════════════════════════════════
// src/data/hud-widgets.js — THE HUD WIDGET CONTRACT, ONE ROW PER WIDGET.
//
// docs/design/WORLD_SHELL.md §2. A widget is this row plus a renderer of the same
// id in src/shell/renderers.js (tests/shell-renderers.mjs pairs them). The fields:
//
//   id         stable id; the renderer key and the [data-hs-widget] attribute
//   label      the name in Settings -> HUD layout
//   about      what it shows, in a line (Settings, under its switch); every removable widget has one
//   layer      'world'  inside the World, shifted clear of the docked windows
//              'screen' anywhere on screen, the strip included
//   anchor     t|m|b + l|c|r
//   dx, dy     px from that anchor's edges (a centred axis offsets from centre)
//   min        [w, h] CSS px
//   opacity    0.4 .. 1 (hover always shows 1)
//   visible    the default
//   removable  false: the widget can never be hidden
//   when       'always' | 'hunt'
//   phone      overrides of anchor/dx/dy/opacity/visible on the phone size class; folded: 'always' starts the widget
//              folded until the player presses its fold, 'alone' only while the hero has no party (hud.js layoutOf)
//   below      (optional) widget ids this one stacks under when it would overlap them (hud.js stackBelow)
//   folded     (optional) the desktop's default fold: 'narrow' starts the widget folded on a screen narrower than
//              --hud-fold-below (tokens.css), 'narrow-alone' only while the hero has no party too (hud.js FOLD_RULES)
//   keepClear  (optional, true) a top bar whose controls no window covers in a hunt: a docked desktop window whose column
//              crosses it starts one gap below it (src/shell/window-fit.js fitDocked; the bottom bars are kept clear by anchor)
//   overBar    (optional, true) on a phone, open and stacked under the hunt bar, it runs to the World's foot over the action bar's
//              column and the bar steps beside it (src/shell/hud-room.js roomForStack, hunt.css; critic audit 2026-12-11)
//   section    (optional) an envelope section behind a server switch: the widget's lines in HUD layout and in Settings are
//              listed only while the server sends it (a feature switched off shows nothing, its settings included)
//
// The player's layout is a DISPLAY preference (residue `hudLayout`, CLAUDE.md §6).
// The hunt widgets show only while the character's envelope carries a hunt.
// ════════════════════════════════════════════════════════════════════════

export const HUD_WIDGETS = Object.freeze([
  Object.freeze({
    id: 'launchers', label: 'Menu icons', layer: 'screen', anchor: 'tr', dx: 0, dy: 0,
    min: Object.freeze([320, 40]), opacity: 1, visible: true, removable: false, when: 'always',
    phone: Object.freeze({}),
  }),
  /* QoL 7: what happened to which character, with the next action (src/shell/alerts.js). Its column is the left one, on
     Chat's head (src/shell/hud-room.js places it over the windows and off the hero); a screen widget, on the panels' left edge. */
  Object.freeze({
    id: 'alerts', label: 'Alerts', about: 'What just happened to each hero, with the press that answers it', layer: 'screen', anchor: 'ml', dx: 21, dy: 0,
    min: Object.freeze([240, 8]), opacity: 1, visible: true, removable: true, when: 'always',
    /* On a phone the stack docks above the bottom bar on the RIGHT (at most 96 px tall, tests/hunt-screen.mjs
       HS-22): that strip is clear world (the Party panel holds the left), and it grows upward, never over the
       bar or its drop menu. Beside a side sheet it steps left into the World's half; under a full-screen window it waits (hunt.css). */
    phone: Object.freeze({ anchor: 'br', dx: 4, dy: 104 }),
  }),
  /* Tracker r16: how many players are online, as the server counts (src/social/players-online.js).
     One short line at the bottom left, standing just above the action bar (whose top is 187 px over the screen's
     foot at a desktop, 170 px tall since 10-25; from 1280 px it spans that corner, hunt.css) with 9 px between,
     clear of the bar, the party and the alerts.
     Off by default on a phone, where the action bar spans that corner (HUD layout can show it). */
  Object.freeze({
    id: 'online', label: 'Players online', about: 'How many players are online now', layer: 'screen', anchor: 'bl', dx: 21, dy: 196,
    min: Object.freeze([96, 22]), opacity: 0.85, visible: true, removable: true, when: 'always',
    iron: Object.freeze({ anchor: 'br', dx: 14, dy: 172 }), slim: 254,
    phone: Object.freeze({ visible: false, dx: 4, dy: 4 }),
  }),
  /* CHAT, SMALL (src/shell/widgets/chat-peek.js; 02-architecture.md 8b.4, lane/ux-first-screen-2): Chat's last two lines and a press that
     opens it, standing on the players-online line in Chat's own corner (its home is bl), gone while the window is open. Off by default on
     a phone, as that line is (the action bar spans the corner; the Social menu holds Chat). */
  Object.freeze({
    id: 'chat-peek', label: 'Small chat', about: 'The last two chat lines while Chat is closed', layer: 'screen', anchor: 'bl', dx: 21, dy: 230,
    min: Object.freeze([96, 22]), opacity: 0.9, visible: true, removable: true, when: 'always',
    iron: Object.freeze({ anchor: 'bl', dx: 14, dy: 12 }), slim: 152,
    phone: Object.freeze({ visible: false, dx: 4, dy: 30 }),
  }),
  /* LIVE EVENTS (src/shell/widgets/event-plate.js; mocks 2026-11-10 SPEC §2): a plate an event on now or starting within a day,
     at the World's top left, in town and in a hunt. In a hunt it STACKS under the Party panel that holds that corner (`below`).
     With no event, or every server switch off, the whole box goes: it takes no room and never moves the camera. `section`: its
     line in Settings, HUD layout, is listed only while the server sends `live_events` (switched off, nothing of it shows). */
  Object.freeze({
    id: 'events', label: 'Live events', about: 'Events on now or starting soon', layer: 'world', anchor: 'tl', dx: 4, dy: 12,
    min: Object.freeze([120, 26]), opacity: 1, visible: true, removable: true, when: 'always',
    below: Object.freeze(['party']), section: 'live_events',
    iron: Object.freeze({ anchor: 'br', dx: 6, dy: 190 }), slim: 272,
    phone: Object.freeze({ dx: 12, dy: 12 }),
  }),
  /* The hunt screen (HUNT_SCREEN_SPEC §1.4): built once, patched in place. */
  Object.freeze({
    id: 'hunt-topbar', label: 'Hunt bar', about: 'Hunting ground, progress and Leave Hunt', layer: 'world', anchor: 'tc', dx: 0, dy: 8,
    min: Object.freeze([300, 40]), opacity: 1, visible: true, removable: true, when: 'hunt', keepClear: true,
    phone: Object.freeze({ anchor: 'tr', dx: 4, dy: 4 }),
  }),
  Object.freeze({
    id: 'party', label: 'Party', about: 'Each party member\'s HP and mana in a hunt', layer: 'world', anchor: 'tl', dx: 12, dy: 12,
    min: Object.freeze([240, 80]), opacity: 0.9, visible: true, removable: true, when: 'hunt', folded: 'narrow-alone',
    /* On a phone it starts folded, in a party too (owner 2026-12-18: the World is 245 px tall); the player's own press stays (hud.js setFolded). */
    phone: Object.freeze({ dx: 4, dy: 4, folded: 'always' }),
  }),
  /* On a phone it shares the top-right corner with the hunt bar, so it STACKS under it (`below`): open, it never
     covers Hunt analyzer, Summary or Leave hunt (QA phone playtest 10-24: one press on it hid all three). */
  Object.freeze({
    id: 'analyzer', label: 'Hunt analyzer', about: 'XP, gold and loot of the current hunt', layer: 'world', anchor: 'tr', dx: 12, dy: 12,
    min: Object.freeze([260, 120]), opacity: 0.9, visible: true, removable: true, when: 'hunt', folded: 'narrow', overBar: true, slim: 54,
    below: Object.freeze(['hunt-topbar']),
    /* the new look starts on its headline, the rest behind Details (owner 2027-01-01: a quieter hunt screen) */
    iron: Object.freeze({ anchor: 'tr', dx: 12, dy: 12, folded: 'always' }),
    phone: Object.freeze({ visible: false, dx: 4, dy: 4 }),
  }),
  /* Tamsin's tally (2026-12-23-tally-tasks.sql): each held kill task's server count, in town and hunting. It
     STACKS under the analyzer on the right edge (`below`, src/shell/hud.js stackBelow): the analyzer grows with
     the hunt, so a fixed right-middle spot ran under it (v0.2.37 run 40020854780, HS-13). In town it is the top
     right corner. With nothing to show it takes no room (widgets/tally-hud.js), so it never moves the camera.
     Off by default on a phone, where it stacks under the hunt bar (HUD layout shows it). */
  Object.freeze({
    id: 'tally', label: 'Tally', about: 'Kills counted for Tamsin\'s tasks', layer: 'world', anchor: 'tr', dx: 12, dy: 12,
    min: Object.freeze([180, 32]), opacity: 0.9, visible: true, removable: true, when: 'always', folded: 'narrow',
    below: Object.freeze(['analyzer', 'hunt-topbar']),
    phone: Object.freeze({ visible: false, dx: 4, dy: 4 }),
  }),
  /* A boss's bar, under the hunt bar: a called boss's, or a ground's boss with lines while he is fought. Otherwise it is quiet and takes no room (widgets/boss-bar.js). */
  Object.freeze({
    id: 'boss-bar', label: 'Boss bar', about: 'A boss\'s HP during the fight', layer: 'world', anchor: 'tc', dx: 0, dy: 56,
    min: Object.freeze([320, 40]), opacity: 1, visible: true, removable: true, when: 'hunt',
    below: Object.freeze(['hunt-topbar']), phone: Object.freeze({ dy: 44 }),
  }),
  Object.freeze({
    /* Shown in town too, so the bar is set up before leaving (its vitals show only in a hunt). */
    id: 'action-bar', label: 'Action Bar', about: 'Hunt supplies, spells and use conditions', layer: 'world', anchor: 'bc', dx: 0, dy: 8,
    min: Object.freeze([320, 64]), opacity: 1, visible: true, removable: true, when: 'always',
    phone: Object.freeze({ dy: 2 }),
  }),
]);
