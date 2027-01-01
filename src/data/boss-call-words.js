// src/data/boss-call-words.js — WHAT CALLING OUT A BOSS SAYS (the rooms and their rules: boss-calls.js). Only the page reads it: the
// engine loads boss-calls.js with every hunt, so a word kept there is weight on every save.
// PURE ESM. Data only.

/* ── THE WORDS (designer's table; `{Boss}` and `{boss}` from the row) ───────────────────────────────────────────────── */
export const BOSS_CALL_WORDS = Object.freeze({
  /* The press opens the warning. The price is one fight's: the line beside the press and the warning's labels say it (a free fight
     reads its event's words, src/data/live-events.js WORDS.open_halls). */
  press: 'Call Out {boss}',
  warnTitle: 'Call Out {boss}?',
  /* LABELS, one a line (Tyler 2026-11-14: "Recommended: 4+ players", "do it like that for everything outside of actual lore"); the note keeps line breaks. */
  warn: Object.freeze([
    'Hits harder than on the ground\n50% HP: summons adds that target non-tanks{guard}\n25% HP: hits even harder\n{ends}',
  ]),
  /* {ends} by the room's Risk (src/core/hunt/room-fall.js): a death on Bold, a fall back on the two safe ones. A keyed hall's warning reads it too */
  warnEnds: Object.freeze({ dies: 'Ends if anyone dies', falls: 'Ends when the party retreats' }),
  /* THE SERIES' LABELS (the slider; Tyler 2026-11-14). EVERY NUMBER IS THE SERVER'S QUOTE (hr_boss_call_view): {n} the fights picked (1 to its
     max_fights), {fee} and {staminaMin} one fight's price, {minutes} one fight's limit, {stamina} and {gold} the picked count's bill (the quote's
     `totals`, never a sum made in the browser), {covers} the fights the room's stamina and gold pay for right now. */
  series: Object.freeze({
    each: 'A fight costs {staminaMin}m of stamina and {fee} gp.',
    eachFree: 'A fight costs {staminaMin}m of stamina and no gold.',
    pick: 'Fight Count',
    fights: 'Fights: {n}',
    stamina: 'Stamina: {staminaMin}m a fight',
    cost: 'Cost: {fee} gp a fight, win or lose',
    costFree: 'Cost: no gold',
    drops: 'Drops on a win',
    none: 'No XP or coin',
    task: 'Hunting Task: {task}',
    limit: 'Time limit: {minutes}m a fight',
    total: 'Total: {stamina}m of stamina, {gold} gp',
    totalFree: 'Total: {stamina}m of stamina',
    covers: Object.freeze({ none: 'Affordable now: none', one: 'Affordable now: 1 fight', other: 'Affordable now: {covers} fights' }),
    /* more than one of this account's heroes in the room ({heroes}, the server's count): whose stamina, whose gold */
    heroes: 'Heroes: {heroes}. Stamina cost applies to each hero.',
    ends: 'Ends on a death, or when stamina runs out',
    endsFalls: 'Ends when the party retreats or stamina runs out',
    confirm: 'Call Out {n} Times',
    confirmOne: 'Call Out Once',
    /* WHAT A WIN CAN DROP (audit F24, 2026-11-15: "Why would I pay to fight the Rat King for nothing?"): the head of the list on the page, and how a row's
       odds read. The list and the odds are the SERVER'S (the quote's `drops`: his table with each row's odds); {pct} is its odds as a percent. */
    dropsHead: 'Possible Drops',
    odds: Object.freeze({ always: 'every win', pct: '{pct}% a win' }),
    /* While the fights run (the hunt's own line) and once they are over (the summary): the server's count of fights and wins, and what it charged. */
    now: 'Fight {fight} of {fights}',
    done: Object.freeze({ won: 'Fight won', lost: 'Fight lost', other: 'Won {won} of {fought} fights' }),
    paid: 'Paid {stamina}m of stamina and {gold} gp',
    paidFree: 'Paid {stamina}m of stamina',
    /* Why a series ended short of its count when the hero could not pay another fight (the session's own end reason, the server's:
       src/hunt-view/summary-model.js endWords reads it for a called room). Labels, the end reasons' shape (text/summary.js end_stamina). */
    ended: Object.freeze({
      stamina: 'Out of stamina for another fight (refills hour for hour in town)',
      gold_out: 'Out of gold for another fight',
    }),
  }),
  /* A boss whose adds shield him (monsters.js phases.guardPm): the warning's {guard}, empty for one whose adds don't. */
  /* NO PER-BOSS CHALLENGE ADVICE (Tyler 2026-11-14: "the player should decide whether or not challenge should be on"; lane/d-march-balance re-fit
     the Chief and Krell so Challenge on and off are both fair, measured in their rows). The label says what the adds do, nothing to turn off. */
  warnGuard: ' and shield the boss until the adds die',
  cancel: 'Cancel',
  /* The status line while the call is out, and once he answers (alone: no party walks in with you). */
  calling: 'Calling {boss} out…',
  answered: Object.freeze({ party: '{Boss} answers, party on the way', alone: '{Boss} answers, heading in' }),
  hunting: 'Not while hunting',
  noQuote: 'Checking…',
  /* THE DANGER, SAID BEFORE THE PRESS (audit F24: a call killed a Level 44 hero whose page had warned of nothing; the keyed hall's card already says what
     wins it). Each line is one fact the SERVER read of the room (the quote's `danger`): {bossLevel} his Level, {lowest} the lowest hero's, {n} the bars
     with no food. Food, a healer, a tank: never a word about Challenge (Tyler 2026-11-14: the player decides). */
  danger: Object.freeze({
    label: 'Warnings',
    under: '{Boss}: Level {bossLevel} vs. lowest hero Level {lowest}. It may be too hard.',
    tank: 'No tank. Bring a hero with a sword and a shield.',
    healer: 'No healer. Bring one, or stock the best food.',
    food: Object.freeze({ one: 'No food on 1 hero\'s bar', other: 'No food on {n} heroes\' bars' }),
  }),
  /* Why the press is off, beside it, before anything was pressed (the quote's `why`, the server's; {who} the seat it names, {fee} and
     {staminaMin} one fight's price). The same codes answer a press in `refused` below, where they also say nobody was charged. */
  /* NATURAL WINS BEFORE THE CALL (Tyler 2026-11-18; the quote's `wins` and the envelope's entry_gates.calls, the server's numbers): {name} the
     boss's own name (monsters.js `n` of the row the call copies), {have} and {need} the server's count and number, {who} a seat's name. A label
     a line: this hero's own count while it falls short, then each other seat that does. */
  wins: '{name} wins: {have}/{need}',
  cant: Object.freeze({
    call_wins: 'Requires {need} {name} wins',
    party_wins: '{who}: {name} wins {have}/{need}',
    call_leader: 'Party leader only',
    call_stamina: 'Requires {staminaMin}m of stamina a fight',
    insufficient_gold: 'Requires {fee} gp a fight',
    party_stamina: '{who}: not enough stamina for a fight',
    party_gold: '{who}: not enough gold for a fight',
  }),
  /* The boss bar (src/shell/widgets/boss-bar.js) past each line, the same words the world calls out (hunt-view/scene.js). */
  bar: Object.freeze({ adds: 'Adds incoming', guarded: 'Shielded by adds', enrage: 'Enraged' }),
  /* The combat log's line, after his name (src/hunt-view/combat-log.js), and what the world calls out over him (src/hunt-view/scene.js). */
  log: Object.freeze({ adds: 'summons adds to attack non-tanks', guarded: 'summons adds to shield the boss and attack non-tanks', enrage: 'is enraged and hits harder' }),
  shout: Object.freeze({ adds: 'Adds!', enrage: 'Enraged!' }),
  /* THE LOSING LINE (src/hunt-view/boss-loss.js): three labels, one a line: where it was lost, what this hero's bar did there, what answers it.
     {pct} his HP at the end; {n} the server's count. */
  loss: Object.freeze({
    fell: Object.freeze({ first: 'Lost with the boss at {pct}% HP', adds: 'Lost with adds alive, boss at {pct}% HP', enrage: 'Lost with the boss enraged at {pct}% HP' }),
    time: Object.freeze({ first: 'Time up, boss at {pct}% HP', adds: 'Time up, adds alive, boss at {pct}% HP', enrage: 'Time up, boss enraged at {pct}% HP' }),
    fact: Object.freeze({ challenge: 'Challenge casts: {n}', heals: 'Heals cast: {n}', area: 'Area attacks cast: {n}', ate: 'Food eaten: {n}' }),
    /* Lost before his adds: what the party lacked, named off its own roles (boss-loss.js lackOf); a party with both is told nothing (QA pass 12:
       "Bring a healer" to a party that had two). */
    lacks: Object.freeze({ healer: 'Tip: Bring a healer', tank: 'Tip: Bring a tank', both: 'Tip: Bring a tank and a healer' }),
    /* What answers each later part of the fight, as a tip. */
    answer: Object.freeze({
      adds: 'Tip: Use area abilities or set Target to Lowest HP to clear adds',
      /* The add wave of a boss whose adds shield him (isGuarded): the one answer the table says decides it (warnGuard above, re-measured 2026-11-14). */
      guarded: 'Tip: Kill the adds first and heal the heroes under attack',
      enrage: 'Tip: Eat earlier and heal sooner below 25% HP',
      /* The enrage of a boss whose adds shield him (isGuarded): what he hits harder is the tank. */
      enrageGuarded: 'Tip: Eat earlier, heal sooner and wear better armor',
    }),
  }),
  /* The verb's own refusals (src/data/refusal-words.js holds them for the table's walker; this is the worded row). Each says it charged nothing. */
  refused: Object.freeze({
    call_wins: 'You need {need} {name} wins first. You weren\'t charged.',
    party_wins: '{who}: {have} of {need} {name} wins. Nobody was charged.',
    call_leader: 'Party leader only',
    bad_fights: 'Pick 1 to {max} fights. You weren\'t charged.',
    call_stamina: 'You need {staminaMin}m of stamina for each fight. You weren\'t charged.',
    party_stamina: '{who} doesn\'t have enough stamina. Nobody was charged.',
    party_gold: '{who} can\'t afford it. Nobody was charged.',
    quote_changed: 'The price changed. You weren\'t charged.',
    call_unknown: 'That call isn\'t available. You weren\'t charged.',
    insufficient_gold: 'You don\'t have enough gold. You weren\'t charged.',
    not_ready: 'Party not ready. Nothing was charged.',
    party_hunting: 'Your party is still hunting. You weren\'t charged.',
  }),
});
