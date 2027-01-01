// src/data/boss-hall-words.js — WHAT A KEYED HALL SAYS (the halls and their rules: boss-halls.js). Only the page reads it: the engine loads
// boss-halls.js with every hunt, so a word kept there is weight on every save.
// PURE ESM. Data only.

/* ── THE WORDS (`{Boss}`, `{boss}`, `{key}` the key item's name, `{hall}` the hall's name, `{minutes}`, `{spell}`, `{s}`, `{names}`) ───── */
export const BOSS_HALL_WORDS = Object.freeze({
  heading: 'Boss Hall',
  /* the confirm group's name for a screen reader (src/shell/windows/boss-hall-pane.js) */
  sure: 'Confirm',
  press: 'Open {hall}',
  /* WHERE A KEY COMES FROM (designer 2026-11-14, lane/d-march-balance: the hand play found the page never said). {source} is `source` with
     the monster whose drops name the hall's key, or nothing when no monster drops it. Labels (Tyler 2026-11-14). */
  /* `party`: nobody's own bag holds one here, and the server names the seat whose key the open takes ({name} that hero's; label style) */
  have: Object.freeze({ none: 'Requires {key}{source}', one: '{key}: 1', other: '{key}: {n}', party: '{key}: held by {name}' }),
  source: ', dropped by {dropper}',
  /* ANY SEAT'S KEY OPENS THE HALL (2027-04-24-hall-key-any-seat.sql: the leader's own first, else the first seat's that holds one it has not
     locked), and the leader still makes the press. So a member who holds one is told it counts, as a label (Tyler 2026-11-14: labels, never
     sentences, outside lore). {n} this hero's keys. */
  memberKey: '{key}: {n}. Only the party leader can open the hall.',
  /* THE DAILY PRIZE (Tyler 2026-11-14 "a daily kill"; 2027-04-25-boss-daily.sql). Label lines, one a line, every one read from the server's
     own `boss_halls` section (src/session/boss-quote.js hallStateOf), never from this browser's clock or bag. {in} the wait to the server's
     next day ("6 h 12 m"), {n} of {m} the heroes this open marches in who can still take today's. `none` is the confirm's own line when
     nobody would: the key is used all the same. `label` names the list for a screen reader. */
  loot: Object.freeze({
    label: 'Loot',
    left: 'Loot: available',
    taken: 'Loot: claimed today',
    next: 'Next: {in}',
    party: 'Party loot: {n} of {m}',
    none: 'Loot: none today, the key is still used',
    /* A HERO'S FIRST WIN ALWAYS PAYS A PIECE (2027-04-25-boss-daily.sql `first`): said while it is still ahead of this hero */
    first: 'First win: one piece, guaranteed',
    /* THE PRIZE TABLE, the numbers the server rolls (src/core/drops.js prizeSlices over the boss's own rows): `table` opens it, {n} its
       pieces; `row` one piece and its share of a roll; `rowFirst` the same while this hero's first win is ahead, both numbers */
    table: 'Loot table: {n} pieces, one roll a day',
    row: '{item}: {pct}%',
    rowFirst: '{item}: {pct}%, first win {first}%',
  }),
  warnTitle: 'Fight {boss}?',
  /* LABELS, one a line (Tyler 2026-11-14), the same shape as a called room's (boss-calls.js warn). */
  warn: Object.freeze([
    'Hits hard\n50% HP: summons adds that target non-tanks{guard}\n25% HP: hits even harder{haste}\n{ends}',
    'Uses {whose} {key}, win or lose\nTime limit: {minutes}m',
  ]),
  /* {whose} in the line above: this hero's own key, or the seat's the server names (any seat's key opens the hall) */
  whose: Object.freeze({ own: 'your', seat: '{name}\'s' }),
  /* the same label as a called room's (boss-calls.js warnGuard): what his adds do, never a move to turn off */
  warnGuard: ' and shield the boss until the adds die',
  /* WHAT WINS (lane/d-march-balance, the v0.2.132 re-play: 0 of 6 on the bars a party is handed). A hall that names a store food (`storeFloor`)
     says it, and its bar line (`words.bars`, label style), under the key line; {food} the store food. A bar under it is told in red by the
     one weak-food rule, naming the slot (src/shell/weak-food.js, the ground pages' own sentence; boss-hall-pane.js foodShortWords).
     "Bring", never "Requires" (fast-forward round 3, pass H: the door said Requires and let a party in on Cooked Shrimp): it is the measured
     advice, and the door asks only for the key */
  food: 'Bring {food} or better on every bar',
  /* a hero whose name the envelope has not sent yet */
  someHero: 'A hero',
  /* the lead-in to the hall's tips (its `words.bars`, label lines, each one change from the bar a party is handed) */
  tips: 'Strategy',
  /* the tips list's name for a screen reader */
  tipsLabel: 'Strategy',
  /* the boss row's phases.hasten: the spell that speeds up under his enrage line */
  warnHaste: ', {spell} comes faster',
  confirm: 'Use the {key}',
  cancel: 'Cancel',
  opening: 'Opening {hall}…',
  opened: Object.freeze({ party: 'Door open, party on the way', alone: 'Door open, heading in' }),
  hunting: 'Not while hunting',
  /* The end card's Hunt again, off for a hall (one door: the key on the ground's page). */
  again: 'Fight again: use another {key} from the hunt\'s page',
  /* The end card's line when the hall's boss is down (summary-model.js END_WORDS.boss_felled is a called room's: it names a title). */
  felled: '{Boss} defeated.',
  /* The boss bar (src/shell/widgets/boss-bar.js): the spell that speeds up, counting down, and a named add while he stands. */
  bar: Object.freeze({ soon: '{spell} in {s}s', casting: '{spell} is coming', named: '{pct}%', namedRage: 'Enraged' }),
  /* The combat log's line when his adds come with a named add among them (src/hunt-view/combat-log.js), after his name. */
  log: Object.freeze({
    named: 'summons {names} and adds to attack non-tanks',
    namedGuarded: 'summons {names} and adds to shield the boss and attack non-tanks',
    namedOnly: 'summons {names} to attack non-tanks',
    namedOnlyGuarded: 'summons {names} to shield the boss and attack non-tanks',
  }),
  /* The verb's own refusals, each moving nothing (supabase/migrations/2027-04-20-boss-hall.sql): each says nothing was used. */
  refused: Object.freeze({
    hall_leader: 'Party leader only',
    no_key: 'Requires {key}. Nothing was used.',
    hall_unknown: 'The hall isn\'t open. Nothing was used.',
    not_ready: 'Party not ready. Nothing was used.',
    party_hunting: 'Party still hunting. Nothing was used.',
  }),
});
