// ════════════════════════════════════════════════════════════════════════
// src/data/quests.js — A NEW ACCOUNT'S QUESTS: FIRST STEPS IN ONE SITTING, THEN GOALS WITH REWARDS.
//
// WHY (2026-12-28): a tip paid nothing for what it taught, and a new account had every icon at once.
// FIRST STEPS is the tutorial: eight quests in one sitting, one on screen at a time, its control ringed, paid once by the server. Each opens its window; the
// others open with their own quests after it. Skip Tutorial opens them all at once. After it nothing leads unasked: the other quests wait in the Tasks list and the Quests window.
// An account made before the quests has none and keeps every window (src/session/path-sections.js).
//
//   QUESTS   one row each, in the order they are listed
//     id      stable, [a-z0-9_]: the server's key (account_quests)
//     level   the Level (the account's highest hero) the quest is offered at
//     opens   the windows it opens (ids of src/data/shell-windows.js)
//     done    { fact, arg?, n? }: what finishes it, judged by the server from its own rows (3592-account-quests.sql hr_quest_fact), never by a client word
//     card    the tutorial row (src/data/hunt-tutorial.js) whose steps and rings lead it, or null: then `win` is the way
//     win     the window the quest is about; `tab` the tab its View opens
//     first   true: a step of First Steps
//     leads   false: nothing to press (a Level to reach)
//     visit   true: the reward is taken inside that window, so the place is seen
//     after   the quest whose reward it needs: listed once that one is paid
//     pays    [[who, what, qty]]: who 'lead' (the hero that claims) or 'each' (every hero of the account; one recruited later is paid with the next claim)
//             or 'pick' (one hero of the account, the player's choice at the claim: that hero claims); `what` an item id or a KITS key (by the hero's
//             starting set)
//   KITS     what a KITS key is for each starting set (src/data/start-kit.js STARTER_SETS)
// tests/quests.mjs holds the tables of 3592-account-quests.sql to these rows.
// Words: src/data/text/quests.js. THE REWARDS ARE BALANCE: a change waits for the owner's yes.
// PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════
import { START_BODY } from './start-kit.js';

/* gloves and a belt in the weight of the set's own first body piece */
const TRIM = Object.freeze({
  bronze_platebody: Object.freeze(['bronze_gauntlets', 'bronze_belt']),
  leather_body: Object.freeze(['leather_gloves', 'leather_belt']),
  apprentice_body: Object.freeze(['apprentice_gloves', 'apprentice_belt']),
});
/* the Level 10 pieces of that weight, and its first boots */
const TEN = Object.freeze({
  bronze_platebody: Object.freeze({ boots: 'iron_boots', gloves: 'iron_gauntlets', belt: 'iron_belt', helm: 'iron_helm', pants: 'iron_platelegs', first: 'bronze_boots' }),
  leather_body: Object.freeze({ boots: 'studded_boots', gloves: 'studded_gloves', belt: 'studded_belt', helm: 'studded_helmet', pants: 'studded_pants', first: 'leather_boots' }),
  apprentice_body: Object.freeze({ boots: 'adept_boots', gloves: 'adept_gloves', belt: 'adept_belt', helm: 'adept_helmet', pants: 'adept_pants', first: 'apprentice_boots' }),
});
const bySet = (f) => Object.freeze(Object.fromEntries(Object.keys(START_BODY).map((s) => [s, f(s)])));

export const KITS = Object.freeze({
  gloves: bySet((s) => TRIM[START_BODY[s]][0]),
  belt: bySet((s) => TRIM[START_BODY[s]][1]),
  /* the first weapon that beats the practice one: at Level 1 the plain weapons have the practice weapons' own damage */
  weapon: Object.freeze({ tank: 'iron_sword', dual_axes: 'iron_hatchets', club: 'iron_warhammer', mage: 'oak_wand', ranger: 'longbow', healer: 'oak_staff',
    javelin: 'iron_javelin', scythe: 'iron_scythe', grimoire: 'oak_grimoire', spirit_blades: 'iron_spirit_blades' }),
  fine_body: bySet((s) => START_BODY[s] + '_fine'),
  first_boots: bySet((s) => TEN[START_BODY[s]].first),
  boots: bySet((s) => TEN[START_BODY[s]].boots),
  iron_gloves: bySet((s) => TEN[START_BODY[s]].gloves),
  iron_belt: bySet((s) => TEN[START_BODY[s]].belt),
  helm: bySet((s) => TEN[START_BODY[s]].helm),
  pants: bySet((s) => TEN[START_BODY[s]].pants),
  dummy: Object.freeze({ tank: 'training_sword_12h_bound', dual_axes: 'training_sword_12h_bound', club: 'training_sword_12h_bound', scythe: 'training_sword_12h_bound',
    ranger: 'training_bow_12h_bound', javelin: 'training_bow_12h_bound', mage: 'training_wand_12h_bound', healer: 'training_wand_12h_bound', grimoire: 'training_wand_12h_bound', spirit_blades: 'training_wand_12h_bound' }),
});

const row = (id, level, opens, done, way, pays) => Object.freeze({ id, level, opens: Object.freeze(opens), done: Object.freeze(done), card: way.card || null, win: way.win, first: way.first === true, visit: way.visit === true, leads: way.leads !== false, tab: way.tab || null, after: way.after || null,
  pays: Object.freeze(pays.map((p) => Object.freeze(p))) });

export const QUESTS = Object.freeze([
  /* FIRST STEPS: one sitting of about 15 minutes, in this order (Tyler 2026-12-28: hours of tutorial is far too long). A window opens with its step, the rest with the last */
  row('mill_cellar', 1, [], { fact: 'cellar', n: 1 }, { win: 'hunts', first: true }, [['each', 'gloves', 1], ['each', 'belt', 1]]),
  row('bar', 5, [], { fact: 'bar', n: 2 }, { win: 'configure-action', first: true }, [['each', 'first_boots', 1]]),
  row('sewer', 5, ['characters', 'hunt-party'], { fact: 'returned', arg: 'millrace_sewer', n: 1 }, { card: 'go_below', win: 'hunts', first: true }, [['each', 'traveler_cape', 1]]),
  row('talents', 5, ['talents'], { fact: 'talents', n: 1 }, { card: 'talent_point', win: 'talents', first: true }, [['each', 'copper_ring', 1]]),
  row('task', 5, ['tally'], { fact: 'task', n: 1 }, { card: 'sewer_task', win: 'tally', first: true }, [['each', 'fine_body', 1]]),
  row('meal', 5, ['skills-trade'], { fact: 'trade', arg: 'cooking', n: 1 }, { card: 'cook_first', win: 'skills-trade', first: true }, [['each', 'hunter_necklace', 1]]),
  row('gear', 5, ['shop', 'storage'], { fact: 'bought', n: 1 }, { win: 'shop', first: true }, [['lead', 'turnip_juice', 40]]),
  row('again', 5, [], { fact: 'again', arg: 'gear', n: 1 }, { win: 'hunts', first: true }, [['lead', 'cooked_shrimp', 100]]),
  /* THE REST OF THE GAME, for whoever wants it: in the Tasks list and the Quests window, never a card unless its View is pressed */
  /* why to come back to the first long hunt (2026-12-29: of nine who stopped, four left it running and only two had put on a Rare; all thirteen who stayed had) */
  row('rare', 6, [], { fact: 'rare', n: 1 }, { win: 'hunt-summary' }, [['each', 'copper_ring', 1]]),
  /* WORK, one at a time (Tyler 2026-12-30: "i don't feel like work was explained worth a damn"): gather, cook, eat it on a hunt, then a longer job, a craft in two jobs through the Work Queue,
     and what a skill's Levels open. Each is done when the goods are made, never when a job starts; n is the skill XP those goods earn */
  row('fish', 6, [], { fact: 'worked', arg: 'fishing', n: 170 }, { win: 'skills-trade' }, [['lead', 'turnip_juice', 40]]),
  row('cook', 6, [], { fact: 'worked', arg: 'cooking', n: 170 }, { win: 'skills-trade', after: 'fish' }, [['lead', 'turnip_juice', 60]]),
  row('eat', 6, [], { fact: 'again', arg: 'cook', n: 1 }, { win: 'hunts', after: 'cook' }, [['lead', 'cooked_shrimp', 200]]),
  row('mine', 8, [], { fact: 'worked', arg: 'mining', n: 500 }, { win: 'skills-trade', after: 'eat' }, [['lead', 'rune_essence', 100], ['lead', 'bones', 10]]),
  row('craft', 10, [], { fact: 'worked', arg: 'runecutting', n: 500 }, { win: 'skills-trade', after: 'mine' }, [['each', 'boots', 1]]),
  row('skill', 10, [], { fact: 'worked', n: 12418 }, { win: 'skills-trade', after: 'craft' }, [['lead', 'marking_brush', 1]]),
  row('bestiary', 6, [], { fact: 'level', n: 6 }, { win: 'wiki', tab: 'bestiary', visit: true }, [['lead', 'cooked_shrimp', 40]]),
  row('havora', 6, ['havora'], { fact: 'level', n: 6 }, { win: 'havora', visit: true }, [['lead', 'turnip_juice', 60]]),
  row('hearth', 6, ['hearth'], { fact: 'burned', n: 1 }, { win: 'hearth', visit: true }, [['lead', 'big_bones', 50]]),
  row('thicket', 8, [], { fact: 'hunted', arg: 'meadowbrook_thicket', n: 1 }, { card: 'into_the_thicket', win: 'hunts' }, [['each', 'graypelt_cloak', 1]]),
  row('farm', 8, ['farm'], { fact: 'planted', n: 1 }, { card: 'plant_land', win: 'farm' }, [['lead', 'turnip_seed', 12]]),
  row('iron', 9, [], { fact: 'level', n: 10 }, { win: 'hunts', leads: false }, [['pick', 'weapon', 1]]),
  row('tower', 10, ['tower', 'honor'], { fact: 'tower', n: 1 }, { card: 'burning_tower', win: 'tower' }, [['lead', 'tower_key_bronze', 1]]),
  row('chest', 10, [], { fact: 'chest', n: 1 }, { win: 'tower', tab: 'chest', after: 'tower' }, [['lead', 'tower_key_bronze', 1]]),
  row('risk', 10, [], { fact: 'risk', n: 1 }, { win: 'hunts' }, [['each', 'iron_belt', 1]]),
  row('ratking', 10, [], { fact: 'hunted', arg: 'millrace_sewer_called', n: 1 }, { win: 'hunts' }, [['each', 'helm', 1]]),
  row('blessing', 11, [], { fact: 'blessed', n: 1 }, { card: 'bless', win: 'shop', tab: 'services' }, [['each', 'iron_gloves', 1]]),
  row('wickstead', 12, [], { fact: 'hunted', arg: 'wickstead', n: 1 }, { card: 'into_the_thicket', win: 'hunts' }, [['each', 'pants', 1]]),
  row('training', 13, ['training'], { fact: 'level', n: 13 }, { win: 'training', visit: true }, [['lead', 'dummy', 1]]),
  row('loadout', 13, [], { fact: 'loadout', n: 1 }, { win: 'hunt-prep' }, [['lead', 'training_shield_12h_bound', 1]]),
  row('house', 14, ['house', 'arena'], { fact: 'house', n: 1 }, { win: 'house' }, [['lead', 'tower_key_silver', 1]]),
  row('temper', 15, [], { fact: 'temper', n: 1 }, { win: 'shop', tab: 'services' }, [['lead', 'temper_salts', 10]]),
  row('market', 15, ['market'], { fact: 'market', n: 1 }, { win: 'market' }, [['lead', 'tower_key_bronze', 1]]),
  row('mosslight', 16, [], { fact: 'hunted', arg: 'mosslight_glade', n: 1 }, { card: 'into_the_thicket', win: 'hunts' }, [['each', 'flint_ring', 1]]),
  row('imbue', 16, [], { fact: 'imbue', n: 1 }, { win: 'skills-trade', after: 'mosslight' }, [['lead', 'magic_essence', 10]]),
  row('maze', 18, [], { fact: 'hunted', arg: 'quickthorn_maze', n: 1 }, { card: 'into_the_thicket', win: 'hunts' }, [['each', 'flint_ring', 1]]),
  /* the two that need another player stand last, so nothing waits behind them */
  row('friend', 6, [], { fact: 'friend', n: 1 }, { win: 'friends' }, [['lead', 'temper_salts', 10]]),
  row('clan', 15, ['clan'], { fact: 'clan', n: 1 }, { win: 'clan' }, [['lead', 'tower_key_bronze', 1]]),
]);

/** First Steps, in order. */
export const FIRST_STEPS = Object.freeze(QUESTS.filter((q) => q.first));

/** A window a quest `opens` is shut until its step, or until its quest is listed (three at a time, so a night away never opens eight at once), and at the latest this
 *  many Levels past the quest's own, for a player who leaves the quests alone. Any other window is open from the start. */
export const OPEN_ANYWAY = 8;

/** THE SCREEN GROWS WITH FIRST STEPS (reviewed 2026-12-28: 47 buttons on the first town screen): a part of the HUD -> the step it is shown from; 9: once they are done.
 *  `more` is the rest of the fight's tools (locked slots, Combat Rules, the Analyzer's other tabs), shown from MORE_FROM_LEVEL (reviewed 2026-12-28: they all came at once at the end).
 *  A display: every key and every window works as before (src/shell/first-screen.js, src/styles/iron-hud.css data-later). */
export const HUD_FROM = Object.freeze({ slots: 2, dock: 3, tools: 9, chat: 9 });
export const MORE_FROM_LEVEL = 10;

/* SKIP TUTORIAL: the player's switch, kept for every hero (src/session/player-switch.js). On, every window follows the older accounts' rule and the steps wait in the Tasks list, still paid when done. */
export const SKIP_STEPS = Object.freeze({ field: 'skipFirstSteps', defaultOn: false });

export const QUEST_BY_ID = Object.freeze(Object.fromEntries(QUESTS.map((q) => [q.id, q])));
