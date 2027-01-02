// ════════════════════════════════════════════════════════════════════════
// src/data/play-switches.js — THE NEW SETTINGS WINDOW'S OWN SWITCHES, AS DATA (?ui=iron; owner-approved Settings, 2026-12-22).
//
// Small on purpose: the residue (src/session/residue.js) and the screens that obey a switch read these on the town's load. The rows a player
// sees are src/data/settings-iron.js, which loads with the window. Each is one pick for every hero (src/session/player-switch.js) unless it
// says otherwise, and what a player who never picked gets is what the game did before it had the setting. Display only: nothing reads one
// to gate or spend (CLAUDE.md §6). PURE ESM DATA.
// ════════════════════════════════════════════════════════════════════════
const word = (field, values, initial = values[0]) => Object.freeze({ field, values: Object.freeze(values), initial });

/** Whose combat text shows: every hero in the party's, or the viewed hero's alone. ONE HERO'S OWN, beside its `combatText` rows. */
export const TEXT_FROM = word('textFrom', ['all', 'me']);
/** The effects on the viewed hero, beside the action bar's Level (src/shell/widgets/iron-effects.js). ONE HERO'S OWN, as the HUD's panels are;
    on until that hero's player turns it off (owner 2026-12-25: "default turn it on for everyone moving forward"). */
export const STATUS_FX = Object.freeze({ field: 'statusFx', defaultOn: true });
/** The size of combat text. */
export const TEXT_SIZE = word('textSize', ['normal', 'large']);
/** The danger marks' colors (src/styles/tokens.css, [data-marks]). */
export const MARK_COLOR = word('markColor', ['red', 'blue', 'yellow', 'white']);
/** Bright flashes; off, they fade in. */
export const FLASH = Object.freeze({ field: 'flashFx', defaultOn: true });
/** Whose effects show in a hunt beside the viewed hero's own and the monsters' (src/data/fx-tier.js): every one, or the strong abilities alone. */
export const FX_PARTY = word('fxParty', ['all', 'strong']);
/** The marks and sparks plain attacks make as they land, any hero's and any monster's but a boss's. Off, the swing, the shot and the number still show. */
export const FX_BASIC = Object.freeze({ field: 'fxBasic', defaultOn: true });
/** The loose pixels: what flies off a blow, and a ground's dust and pollen. */
export const FX_BITS = word('fxBits', ['full', 'less', 'off']);
/** A brighter edge round every hero, for a player who loses theirs in a crowd (src/world/render/hero-rim.js). */
export const HERO_EDGE = Object.freeze({ field: 'heroEdge', defaultOn: false });
/** Less motion: the device's own setting, or the player's answer over it (src/render/motion.js). */
export const MOTION = word('motion', ['auto', 'on', 'off']);
/* a share of the sound volume, one a kind of sound (src/shell/sound-watch.js) */
const share = (field) => Object.freeze({ field, min: 0, max: 100, step: 10, initial: 100 });
export const SFX_FIGHT = share('sfxFight');
export const SFX_LOOT = share('sfxLoot');
export const SFX_UI = share('sfxUi');
/** Sound while another window or tab is in use: silent then, unless the player asks for it. */
export const SOUND_BACK = Object.freeze({ field: 'sfxBack', defaultOn: false });
/** The size of Chat's lines, and whether its offensive words are hidden (src/shell/windows/chat-iron.js). */
export const CHAT_SIZE = word('chatSize', ['normal', 'large']);
export const CHAT_FILTER = Object.freeze({ field: 'chatClean', defaultOn: true });
/** The Town Crier in Chat: the lines players pay for and the townsfolk's tips (Tyler 2026-12-25: "an option to mute the town crier stuff").
    Off, Chat holds neither and counts neither as unread (src/social/chat-store.js), but for a line this account paid for itself. */
export const CRIER_SHOWN = Object.freeze({ field: 'crierShown', defaultOn: true });
/** The report that opens by itself after a boss's own room is won, the first win's screen too (Tyler 2026-12-26: "an option to not show boss kill reports").
    Off, the hunt's report is still there to open (src/shell/boss-reports.js). */
export const BOSS_KILL_REPORTS = Object.freeze({ field: 'bossReports', defaultOn: true });
/** A hero back in town puts its materials in Storage by itself (src/shell/widgets/iron-tidy.js). */
export const AUTO_STORE = Object.freeze({ field: 'autoStore', defaultOn: true });
/** A purchase of this much gold or more asks first (src/shell/spend-ask.js); the presses that always ask still do. */
export const CONFIRM_OVER = word('buyAsk', ['never', '10k', '100k', '1m'], '100k');
/** Which alerts tell the player, in the game and as desktop notifications: `kinds` are the alert centre's (src/data/alerts.js). The two with none
    are this file's own (src/shell/desk-news.js). */
const told = (id, field, defaultOn, ...kinds) => Object.freeze({ id, field, defaultOn, kinds: Object.freeze(kinds) });
export const ALERT_PICKS = Object.freeze([told('end', 'alEnd', true, 'ended'), told('die', 'alDie', true, 'death'), told('rare', 'alRare', true, 'rare'), told('done', 'alDone', true, 'work', 'trained'),
  told('stam', 'alStam', false), told('whis', 'alWhis', true, 'whisper'), told('friend', 'alFriend', false),
  told('party', 'alParty', true, 'party', 'partywarn', 'split', 'backrow'), told('news', 'alNews', true, 'market', 'tally', 'clan')]);
