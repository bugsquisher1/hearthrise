// ════════════════════════════════════════════════════════════════════════
// src/data/text/death.js — THE DEATH POPUP'S WORDS: the Level a death took and
// what the Blessings kept (src/shell/death-popup.js).
//
// One row per sentence, read by t('death.<key>'). Every number is the server's
// death row (hr_death_log_view): a death costs a share of the total Level XP
// and can take a Level (Tyler 2026-11-09, 2027-03-25-death-share.sql).
// ════════════════════════════════════════════════════════════════════════

export const DEATH_TEXT = Object.freeze({
  /* The popup's head and lines (src/shell/death-popup.js deathWords). {xp} "1,200 Level XP and 40 Melee XP". */
  title: '{name} died',
  title_in: '{name} died in {ground}',
  title_by: '{name} was killed by {monster} in {ground}',
  slain_by: '{name} was slain by {monster} in {ground}',   // ?ui=iron: the word its death card uses
  killed: 'Killed by {monster}',
  slain_short: 'Slain by {monster}',   // the same under ?ui=iron, in the Party list, the notices and the Deaths tab
  lost: '{xp} lost',
  lost_none: 'No XP Lost',
  /* one unit for a death everywhere (death-popup.js deathXp): its Level XP, "+ skill XP" when it took any; the popup and the Deaths tab's opened row list them */
  xp_level: '{xp} Level XP',
  xp_level_skills: '{xp} Level XP + skill XP',
  /* the Deaths tab's row (windows/character/deaths.js lostWords) */
  lost_level: '{xp} lost',
  lost_skills: '{xp} skill XP lost',
  lost_nothing: 'No XP lost',
  /* Said only when the row's level_to is under its level_from. */
  level_dropped: 'You dropped from Level {from} to Level {to}.',
  /* No Blessing was held. {free} is free_until while Blessings are free for this hero, else nothing. */
  no_blessing: 'No Blessing was active.{free}',
  free_until: ' Blessings are free below Level {level}.',
  /* {count} is how many Blessings the death used up (the row's `blessings`), {xp} what they kept. */
  blessing_kept: { one: 'A Blessing saved {xp} and is now used up.', other: '{count} Blessings saved {xp} and are now used up.' },
  blessing_used: { one: 'A Blessing was used up.', other: '{count} Blessings were used up.' },
  /* The press to Shop → Services while the hero lacks a Blessing: "Bless again" once this death used them up (QA audit 2026-11-18 A3). */
  bless: 'Blessings',
  more: 'Details',
  bless_again: 'Bless Again',
  /* The press to Hunts (death-popup.js deathWayWords): the party still hunts, or the ground was over the hero's Level */
  rejoin: 'Rejoin Party',
  change_ground: 'Change ground',
  /* A HERO THAT FELL OUT OF ITS PARTY (src/shell/fallen.js, Tyler 2026-12-19): why, what it does now, and the way back */
  out_of: 'Out of {item}',
  /* the alert's and System chat's line: {died} is title_by, {now} a now_ row */
  died_now: '{died}. {now}.',
  died_by: 'Killed by {monster}',
  now_town: 'Back in town',
  now_back: 'Returns to the hunt {minutes} minutes after the death',
  now_alone: 'Hunting Alone in {ground}',
  now_training: 'Training in Town',
  now_work: 'Working in Town',
  going_back: '{name} is going back to the party…',
  back_going: '{name} is on the way back to the party.',
  back_seated: '{name} is back in the party.',
  /* WHAT WOULD HAVE HELPED, at the Level died at (death-popup.js whyWords): advice, kept as short sentences. A boss room (a call
     or a hall) is one pull, so it never says to pull less. */
  why_in_range: 'Wear better armor, eat sooner, or lower the Depth Limit in Hunts.',
  why_in_room: 'Wear better armor, eat sooner, or bring a healer.',
  /* ...for a party that had a Healer (death-popup.js hasHealer): never suggest what it already has */
  why_in_room_healed: 'Wear better armor, bring better food, or heal sooner.',
  /* {count} Levels under the ground's floor */
  why_under: { one: 'You were {count} Level too low for this ground.', other: 'You were {count} Levels too low for this ground.' },
  /* ...in a boss room, {count} Levels under the boss's own Level; {boss} as a sentence names him ("the Rat King", "Lord Krell") */
  why_under_boss: { one: 'You were {count} Level below {boss}.', other: 'You were {count} Levels below {boss}.' },
});
