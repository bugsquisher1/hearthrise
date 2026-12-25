// The Hearthrise Discord server as data: roles, channels, posts, word filter, join questions.
// setup.mjs makes the server match this file. It adds and edits. It never deletes.
export const P = {
  ADD_REACTIONS: 6n, VIEW: 10n, SEND: 11n, MANAGE_MESSAGES: 13n, MENTION_EVERYONE: 17n, MODERATE: 40n,
  MANAGE_THREADS: 34n, PUBLIC_THREADS: 35n, SEND_IN_THREADS: 38n, PIN: 51n,
};
export const bits = (...names) => names.reduce((n, k) => n | (1n << P[k]), 0n);

export const ROLES = [   // top to bottom
  { key: 'dev', name: 'Developer', color: 0xc9a24a, hoist: true },
  { key: 'mod', name: 'Moderator', color: 0x7a8791, hoist: true, perms: bits('MODERATE') },
  { key: 'tester', name: 'Tester', color: 0xc8662a, hoist: true },
  { key: 'pt', name: 'Português', color: 0x5f8f5a },
  { key: 'pl', name: 'Polski', color: 0xa84a4a },
  { key: 'patch', name: 'Patch Notes', mentionable: false },
  { key: 'events', name: 'Events', mentionable: false },
];

// readOnly: members read, react and nothing else. staff: only Moderators and the bot see it.
// mark: the little picture in front of the name. news: becomes an announcement channel once Discord's Community switch is on. optional: only used when an existing channel is placed there.
export const CATEGORIES = [
  { key: 'start', name: 'Start Here', channels: [
    { key: 'welcome', name: 'welcome', mark: '🔥', readOnly: true, topic: 'What Hearthrise is and where to find things.' },
    { key: 'rules', name: 'rules', mark: '📜', readOnly: true, topic: 'Seven rules. They cover the server and the game.' },
    { key: 'announcements', name: 'announcements', mark: '📣', readOnly: true, news: true, topic: 'Big news: events, planned downtime, launch dates.' },
    { key: 'patch-notes', name: 'patch-notes', mark: '🔧', readOnly: true, news: true, topic: 'What changed in each version.' },
    // The game posts in these two through a webhook. "soon" keeps them hidden until it does; set it to false to open them.
    { key: 'town-crier', name: 'town-crier', mark: '🔔', readOnly: true, soon: true, webhook: { name: 'Town Crier', file: 'discord-feed-webhook', picture: 'crier' }, topic: 'Straight from the game: Rares, boss kills, Depth records.' },
    { key: 'leaderboard', name: 'leaderboard', mark: '🏆', readOnly: true, soon: true, webhook: { name: 'Leaderboard', file: 'discord-leaderboard-webhook', picture: 'ratcrown' }, topic: 'Who is ahead right now. Updates by itself.' },
  ] },
  { key: 'town', name: 'Havora', channels: [
    { key: 'general', name: 'general', mark: '💬', topic: 'Anything Hearthrise. Or not Hearthrise.' },
    { key: 'find-a-party', name: 'find-a-party', mark: '⚔️', topic: 'Looking for people to hunt with, or a clan. Say your Level, your weapon and when you play.' },
    { key: 'screenshots', name: 'screenshots', mark: '📸', topic: 'Drops, builds, wipes, weird stuff.' },
    { key: 'bot-commands', name: 'bot-commands', mark: '🤖', topic: 'Look up heroes, items and hunting grounds without filling up general.' },
  ] },
  { key: 'feedback', name: 'Help and Feedback', channels: [
    { key: 'help', name: 'help', mark: '❓', topic: 'Stuck? Ask anything about the game.' },
    { key: 'bug-reports', name: 'bug-reports', mark: '🐛', topic: 'Say what you did, what happened, and add a screenshot if you can. Reports sent from inside the game land here too. Exploits go to Tyler by private message, not here.' },
    // A forum: every idea is its own post, with its votes and replies. The topic shows as "Post Guidelines" while somebody writes one.
    { key: 'proposals', name: 'proposals', mark: '💡', type: 15, topic: 'One idea per post. Tell me what bugs you now and what you\'d do instead.\n\n✅ if you want it, ❌ if you don\'t. Broken stuff goes in bug-reports.' },
    // Stays open beside it until the server grows (Tyler, Dec 25). To retire it: move it to the Archive below and take it out of ONBOARDING.defaults.
    { key: 'suggestions', name: 'suggestions', mark: '💡', soon: false, topic: 'One idea per message. React to the ones you want.' },
  ] },
  { key: 'languages', name: 'Languages', channels: [
    { key: 'portugues', name: 'português', mark: '🇧🇷', topic: 'Hearthrise em português.' },
    { key: 'polski', name: 'polski', mark: '🇵🇱', topic: 'Hearthrise po polsku.' },
  ] },
  { key: 'voice', name: 'Voice', channels: [
    { key: 'hearthside', name: 'Hearthside', mark: '🔥', type: 2 },
    { key: 'party', name: 'Party', mark: '⚔️', type: 2, limit: 4 },
  ] },
  { key: 'staff', name: 'Staff', staff: true, channels: [
    { key: 'staff-chat', name: 'staff-chat', topic: 'Moderators and Discord\'s own notices.' },
    { key: 'mod-log', name: 'mod-log', topic: 'Messages the word filter stopped.' },
  ] },
  // Channels from before that players no longer need. Hidden, with every message still in them.
  { key: 'archive', name: 'Archive', staff: true, optional: true, channels: [
    { key: 'clan-leaders', name: 'clan-leaders', optional: true },
    { key: 'clan-recruitment', name: 'clan-recruitment', optional: true },
    { key: 'hall-of-fame', name: 'hall-of-fame', optional: true },
    { key: 'rules-spare', name: 'rules-spare', optional: true },   // the second #rules Discord's Community setup made
  ] },
];
// Twitch, later: a "Streamer" role and #streams under Havora, once the game's stream feature exists.

const RULES_AND_LINKS = { game: 'https://hearthrise.net/play.html', invite: 'https://discord.gg/NH44eMUYDK' };
// {#key} becomes a link to that channel, {:name} one of the emojis below. A card is a list of texts, 'line' and buttons.
export const POSTS = {
  welcome: [{ color: 0xc8662a, picture: 'welcome.gif', card: [
`Hey, welcome in. I'm Tyler. When something breaks, that was me.

Hearthrise is an idle MMORPG that runs in your browser. You put together a party of heroes, send them hunting, and they keep fighting after you close the tab. Then you come back and find out how it went.

It's free while it's in beta.`,
    { buttons: [{ label: 'Play Hearthrise', url: RULES_AND_LINKS.game, emoji: 'sword' }] },
    'line',
`{:codex} {#rules} is short, please read it
{:hammer} {#patch-notes} is what I changed, {#announcements} is the big stuff
{:hearth} {#general} is for hanging out
{:shield} {#find-a-party} if your heroes need friends or a clan
{:chest} {#screenshots} for drops, builds and wipes
{:lantern} {#help} if you're stuck
{:rat} {#bug-reports} when something's broken
{:mend} {#proposals} when you've got an idea
{:pumpkin} {#portugues} and {#polski} if English isn't your thing`,
    'line',
`{:ratspin} There's a pile of emojis in here from the game, use them. Bring a friend too: ${RULES_AND_LINKS.invite}

-# You can also report a bug from inside the game: Menu, Settings, Help, Report a Problem.`,
  ] }],
  rules: [{ color: 0xc9a24a, card: [
`These go for this server and for chat in the game.`,
    'line',
`1. Be decent. Trash talk about somebody's build is fine. Slurs, harassment and threats are not, and you're gone the first time.
2. You need to be 13 or older. That's Discord's rule and mine.
3. Nothing sexual, and nothing gory outside of what the rats do to you.
4. No spam, no ads, no invites to other servers unless you ask me first.
5. Found an exploit? Message me privately and don't share it. I'd rather thank you than ban you.
6. No selling items, gold or accounts for real money.
7. It's a beta. Stuff will break and progress can be reset. I'll say so here first.`,
    'line',
`{:gull} If something's wrong with a person or your account, message me directly.`,
  ] }],
  portugues: [{ color: 0x5f8f5a, card: [`Esse canal é pra falar de Hearthrise em português. O jogo também tem português do Brasil, em Menu, Settings. Se achar uma tradução estranha, me avisa aqui. (Eu uso tradutor, então pega leve comigo.)`] }],
  polski: [{ color: 0xa84a4a, card: [`Tu gadamy o Hearthrise po polsku. Gra też ma polską wersję, w Menu, Settings. Jeśli jakieś tłumaczenie brzmi dziwnie, napisz tutaj. (Używam tłumacza, więc wybaczcie błędy.)`] }],
};

// The two votes on every post in #proposals. Discord puts the first there by itself, votes.mjs adds the second.
export const VOTES = ['✅', '❌'];

// Posts in #proposals, oldest first. Each is made once and never rewritten, so a title changed here would post it again.
// pinned: stays on top, closed to replies and without votes.
export const PROPOSALS = [
  { title: 'How this works', pinned: true, text:
`Got an idea for the game? Make a post, one idea each. Tell me what bugs you now and what you'd do instead.

✅ if you want it, ❌ if you don't. Reply if there's more to say, especially if you voted ❌.

I'll put my own ideas in here too, before they go in the game. Lots of ✅ isn't a promise, but I do look.

Broken stuff goes in {#bug-reports}. Any language is fine, I use a translator.` },
  { title: 'Simpler gear, and one armor bonus you pick', pictures: ['gear-1-bag.png', 'gear-2-armor.png', 'gear-3-rare.png'], text:
`early gear is a lot to sort through. here's an idea, nothing is built yet so tell me if it sucks

1. Fine, Fitted, Reinforced, Heavy and True stop dropping. an Iron Platebody is just an Iron Platebody, so they stack. first pic is the same bag before and after, 84 slots down to 59

2. instead you pick one bonus for your whole hero in Talents: 8% less damage taken, 8% chance to dodge, or +5% crit chance. it's free and you can swap it in town. it starts on one that fits your weapon, so you can ignore it if you want. second pic

3. every Rare gets the Fine bonus built in, so you don't have to choose between better stats and a Trait anymore. third pic

in my tests at Depth 25 on Bold (with the next balance update in), crit was about 2-3% more kills. defense and dodge were about 3-10% less spent on supplies

✅ or ❌, and tell me: would you actually swap between those three, or pick one and forget it? would you miss finding Fitted or Reinforced stuff?` },
  { title: 'Open all your caches in one go', pictures: ['caches-1-before.png', 'caches-2-after.png'], text:
`caches land on every hero and take way too many clicks. I counted, 8 caches on four heroes is 52 clicks. this gets it down to 11. it's built but not in the game yet

- one window with the whole party's caches, no switching heroes
- Open All opens one, you pick your reward, then the next one opens
- clicking a reward keeps it, no Keep button after
- gear says who it's an upgrade for, and you can equip it right there

what's inside, the prices and the odds stay the same. you'd still have to be in town to open them

one more change: Open wouldn't ask you to confirm anymore, the price is just on the button. good or bad?

✅ or ❌` },
];

// Discord's own filter. The Huntera channel is left out of every rule.
export const FILTER = [
  { name: 'Slurs and sexual content', trigger_type: 4, trigger_metadata: { presets: [2, 3] }, say: "That word isn't allowed here." },
  { name: 'Spam', trigger_type: 3, say: 'That looked like spam. If it wasn\'t, message Tyler.' },
  { name: 'Mass mentions', trigger_type: 5, trigger_metadata: { mention_total_limit: 6, mention_raid_protection_enabled: true }, say: 'Too many mentions in one message.' },
  { name: 'Invites to other servers', trigger_type: 1, say: 'Ask Tyler before posting an invite to another server.',
    trigger_metadata: { regex_patterns: ['(?i)(discord\\.gg|discord(app)?\\.com/invite)/[a-z0-9-]+'], allow_list: ['*discord.gg/NH44eMUYDK*'] } },
];

// Drawn by make-art.mjs from the game's own art, into art/emoji. "icon" is a still, the rest move.
const icon = (folder, names) => Object.fromEntries(Object.entries(names).map(([name, file]) => [name, { icon: `${folder}/${file}` }]));
export const EMOJI = {
  ...icon('factions', { hearth: 'first_flame' }),
  ...icon('heads', { ratking: 'rat_king', coppercap: 'chief_coppercap', rat: 'rat', slime: 'slime', lordkrell: 'lord_krell', burnmaster: 'the_burnmaster', oldfurnace: 'the_old_furnace', siryew: 'sir_yew',
    captainhask: 'captain_hask', gaffernibb: 'gaffer_nibb', hangman: 'hangman_crale', coldwell: 'coldwell', oldsallow: 'old_sallow', sistermarl: 'sister_marl', grayjaw: 'grayjaw', wyvern: 'crag_wyvern',
    granaryrat: 'granary_rat', spider: 'cistern_spider', goblin: 'goblin_scavenger', gull: 'pan_gull', bear: 'brook_bear', wight: 'wight' }),
  ...icon('items', { ratcrown: 'rat_kings_crown', chest: 'cache_krells_hold', gold: 'gold_bar', ruby: 'ruby', dragongem: 'dragon_gem', emberheart: 'emberheart', medal: 'captain_medal', key: 'tower_key_gold',
    sword: 'dawn_sword', shield: 'dawn_shield', hammer: 'dawn_warhammer', hatchets: 'ember_hatchets', bow: 'yew_bow', crossbow: 'runewood_crossbow', staff: 'runewood_staff', wand: 'greenfire_wand', codex: 'runewood_codex',
    club: 'klappas_club', cauldron: 'coppercaps_cauldron', pickaxe: 'pickaxe', fishingrod: 'fishing_rod', bones: 'bones', burnt: 'burnt_food', potato: 'potato', pumpkin: 'pumpkin', shark: 'shark', moonbloom: 'moonbloom', lantern: 'grave_lantern' }),
  ...icon('supplies', { shrimp: 'salted_shrimp' }), ...icon('abilities', { fireball: 'fireball', mend: 'mend' }),
  crier: { atlas: 'common', sprite: 'npc_crier', each: 1 },
  loot: { icon: 'items/cache_krells_hold', fx: 'fx_loot_sparkle', at: [0.5, 0.35], rest: 4, ms: 90 },
  levelup: { atlas: 'heroes', sprite: 'outfit_berserker', fx: 'fx_level_up', at: [0.5, 0.55], rest: 3 },
  ratspin: { atlas: 'hunt', sprite: 'rat', clip: 'walk', dirs: 's se e ne n nw w sw', each: 2, ms: 80 },
  ratking_attack: { atlas: 'hunt', sprite: 'rat_king', clip: 'attack', ms: 100 },
  slimehop: { atlas: 'hunt', sprite: 'slime', clip: 'walk', ms: 100 },
  bonk: { atlas: 'heroes', sprite: 'outfit_brute', clip: 'attack', dirs: 'e', ms: 90 },
  rip: { atlas: 'heroes', sprite: 'outfit_berserker', clip: 'death', ms: 160 },
  spiderwalk: { atlas: 'hunt', sprite: 'cistern_spider', clip: 'walk', ms: 90 },
};

export const ONBOARDING = {
  defaults: ['welcome', 'rules', 'announcements', 'patch-notes', 'general', 'find-a-party', 'screenshots', 'bot-commands', 'help', 'bug-reports', 'proposals', 'suggestions'],
  prompts: [
    { title: 'What should I ping you about?', options: [
      { title: 'Patch Notes', description: 'Every new version', emoji: '📜', role: 'patch' },
      { title: 'Events', description: 'Bonus weekends and holidays', emoji: '🎉', role: 'events' } ] },
    { title: 'Do you speak one of these?', options: [
      { title: 'Português', description: 'Opens #português', emoji: '🇧🇷', role: 'pt', channel: 'portugues' },
      { title: 'Polski', description: 'Opens #polski', emoji: '🇵🇱', role: 'pl', channel: 'polski' } ] },
  ],
};
