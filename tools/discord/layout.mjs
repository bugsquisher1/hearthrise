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
// community: needs Discord's Community switch. optional: only used when an existing channel is placed there.
export const CATEGORIES = [
  { key: 'start', name: 'Start Here', channels: [
    { key: 'welcome', name: 'welcome', readOnly: true, topic: 'What Hearthrise is and where to find things.' },
    { key: 'rules', name: 'rules', readOnly: true, topic: 'Seven rules. They cover the server and the game.' },
    { key: 'announcements', name: 'announcements', readOnly: true, news: true, topic: 'Big news: events, planned downtime, launch dates.' },
    { key: 'patch-notes', name: 'patch-notes', readOnly: true, news: true, topic: 'What changed in each version.' },
  ] },
  { key: 'town', name: 'Havora', channels: [
    { key: 'general', name: 'general', topic: 'Anything Hearthrise. Or not Hearthrise.' },
    { key: 'game-discussion', name: 'game-discussion', optional: true, topic: 'Builds, Depths, bosses, what to do next.' },
    { key: 'find-a-party', name: 'find-a-party', topic: 'Looking for people to hunt with. Say your Level, your weapon and when you play.' },
    { key: 'clan-recruitment', name: 'clan-recruitment', optional: true, topic: 'Clans looking for members, and members looking for clans.' },
    { key: 'screenshots', name: 'screenshots', topic: 'Drops, builds, wipes, weird stuff.' },
    { key: 'hall-of-fame', name: 'hall-of-fame', optional: true, readOnly: true, topic: 'Firsts, records and things worth bragging about.' },
    { key: 'bot-commands', name: 'bot-commands', topic: 'Look up heroes, items and hunting grounds without filling up general.' },
  ] },
  { key: 'feedback', name: 'Help and Feedback', channels: [
    { key: 'help', name: 'help', type: 15, community: true, emoji: '👍',
      topic: 'Ask anything about the game. One question per post, so the next person can find the answer.',
      tags: ['Getting Started', 'Hunting', 'Gear', 'Trades', 'Account', '!Answered'] },
    { key: 'bug-reports', name: 'bug-reports', type: 15, community: true, emoji: '🐛',
      topic: 'One bug per post. Say what you did, what happened, and add a screenshot if you can. Report exploits by private message, not here.',
      tags: ['Hunting', 'Town', 'Trades', 'Chat', 'Phone', 'Text', '!Looking Into It', '!Fixed', '!Not a Bug'] },
    { key: 'suggestions', name: 'suggestions', type: 15, community: true, emoji: '🔥',
      topic: 'One idea per post. Tell me the problem first, then your fix. React 🔥 on the ones you want.',
      tags: ['Hunting', 'Gear', 'Trades', 'Interface', 'Social', '!Planned', '!Added', '!Not Planned'] },
  ] },
  { key: 'languages', name: 'Languages', channels: [
    { key: 'portugues', name: 'português', topic: 'Hearthrise em português.' },
    { key: 'polski', name: 'polski', topic: 'Hearthrise po polsku.' },
  ] },
  { key: 'voice', name: 'Voice', channels: [
    { key: 'hearthside', name: 'Hearthside', type: 2 },
    { key: 'party', name: 'Party', type: 2, limit: 4 },
  ] },
  { key: 'staff', name: 'Staff', staff: true, channels: [
    { key: 'staff-chat', name: 'staff-chat', topic: 'Moderators and Discord\'s own notices.' },
    { key: 'mod-log', name: 'mod-log', topic: 'Messages the word filter stopped.' },
    { key: 'game-reports', name: 'game-reports', optional: true, topic: 'Reports sent from inside the game.' },
    { key: 'game-alerts', name: 'game-alerts', optional: true, topic: 'Automatic server alerts.' },
  ] },
  // Channels from before that players no longer need. Hidden, with every message still in them.
  { key: 'archive', name: 'Archive', staff: true, optional: true, channels: [
    { key: 'clan-leaders', name: 'clan-leaders', optional: true },
    { key: 'old-rules', name: 'old-rules-and-info', optional: true },
    { key: 'old-bug-reports', name: 'old-bug-reports', optional: true },
    { key: 'old-suggestions', name: 'old-suggestions', optional: true },
  ] },
];
// Twitch, later: a "Streamer" role and #streams under Havora, once the game's stream feature exists.

const RULES_AND_LINKS = { game: 'https://hearthrise.net/play.html', invite: 'https://discord.gg/NH44eMUYDK' };
export const POSTS = {   // {#key} becomes a link to that channel
  welcome: [{ picture: 'welcome.png', text:
`Hey, welcome to Hearthrise.

It's an idle MMORPG that runs in your browser. You put together a party of heroes, send them hunting, and they keep fighting after you close the tab. Then you come back and find out how it went.

I'm Tyler. I make it by myself, so when something breaks, that was me.

Play it here, it's free while it's in beta: <${RULES_AND_LINKS.game}>

**Where stuff is**
{#rules} is short, please read it
{#patch-notes} is what I changed and {#announcements} is the big stuff
{#general} is for hanging out
{#find-a-party} if your heroes need friends
{#help} if you're stuck
{#bug-reports} when something's broken, {#suggestions} when you've got an idea
{#portugues} and {#polski} if English isn't your thing

You can also report a bug from inside the game: Menu, Settings, Help, Report a Problem.

Bring a friend: ${RULES_AND_LINKS.invite}` }],
  rules: [{ text:
`These go for this server and for chat in the game.

1. Be decent. Trash talk about somebody's build is fine. Slurs, harassment and threats are not, and you're gone the first time.
2. You need to be 13 or older. That's Discord's rule and mine.
3. Nothing sexual, and nothing gory outside of what the rats do to you.
4. No spam, no ads, no invites to other servers unless you ask me first.
5. Found an exploit? Message me privately and don't share it. I'd rather thank you than ban you.
6. No selling items, gold or accounts for real money.
7. It's a beta. Stuff will break and progress can be reset. I'll say so here first.

If something's wrong with a person or your account, message me directly.` }],
  portugues: [{ text: `Esse canal é pra falar de Hearthrise em português. O jogo também tem português do Brasil, em Menu, Settings. Se achar uma tradução estranha, me avisa aqui. (Eu uso tradutor, então pega leve comigo.)` }],
  polski: [{ text: `Tu gadamy o Hearthrise po polsku. Gra też ma polską wersję, w Menu, Settings. Jeśli jakieś tłumaczenie brzmi dziwnie, napisz tutaj. (Używam tłumacza, więc wybaczcie błędy.)` }],
};

// Discord's own filter. The Huntera channel is left out of every rule.
export const FILTER = [
  { name: 'Slurs and sexual content', trigger_type: 4, trigger_metadata: { presets: [2, 3] }, say: "That word isn't allowed here." },
  { name: 'Spam', trigger_type: 3, say: 'That looked like spam. If it wasn\'t, message Tyler.' },
  { name: 'Mass mentions', trigger_type: 5, trigger_metadata: { mention_total_limit: 6, mention_raid_protection_enabled: true }, say: 'Too many mentions in one message.' },
  { name: 'Invites to other servers', trigger_type: 1, say: 'Ask Tyler before posting an invite to another server.',
    trigger_metadata: { regex_patterns: ['(?i)(discord\\.gg|discord(app)?\\.com/invite)/[a-z0-9-]+'], allow_list: ['*discord.gg/NH44eMUYDK*'] } },
];

export const EMOJI = {   // name: picture under assets/icons-bundle/pixel
  hearth: 'factions/first_flame', ratking: 'heads/rat_king', coppercap: 'heads/chief_coppercap', rat: 'heads/rat',
  slime: 'heads/slime', shrimp: 'supplies/salted_shrimp', fireball: 'abilities/fireball', mend: 'abilities/mend',
};

export const ONBOARDING = {
  defaults: ['welcome', 'rules', 'announcements', 'patch-notes', 'general', 'find-a-party', 'screenshots', 'bot-commands', 'help', 'bug-reports', 'suggestions'],
  prompts: [
    { title: 'What should I ping you about?', options: [
      { title: 'Patch Notes', description: 'Every new version', emoji: '📜', role: 'patch' },
      { title: 'Events', description: 'Bonus weekends and holidays', emoji: '🎉', role: 'events' } ] },
    { title: 'Do you speak one of these?', options: [
      { title: 'Português', description: 'Opens #português', emoji: '🇧🇷', role: 'pt', channel: 'portugues' },
      { title: 'Polski', description: 'Opens #polski', emoji: '🇵🇱', role: 'pl', channel: 'polski' } ] },
  ],
};
