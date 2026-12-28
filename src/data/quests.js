// ════════════════════════════════════════════════════════════════════════
// src/data/quests.js — A NEW ACCOUNT'S QUESTS: ONE SYSTEM EACH, ONE REWARD EACH, AND THE LEVEL EACH WINDOW OPENS AT.
//
// WHY (2026-12-28): a tip paid nothing for what it taught, and a new account had every icon at once.
// So a new account is led by quests. One is on screen at a time; its control is ringed; the server pays it once. The windows open about one a Level, each
// with the quest that teaches it. An account made before the quests has none and keeps every window (src/session/path-sections.js).
//
//   QUESTS   in the order they are led, one row each
//     id      stable, [a-z0-9_]: the server's key (account_quests)
//     level   the Level (the account's highest hero) the quest is offered at
//     opens   the windows that open at that Level (ids of src/data/shell-windows.js)
//     done    { fact, arg?, n? }: what finishes it, judged by the server from its own rows (3505-account-quests.sql hr_quest_fact), never by a client word
//     card    the tutorial row (src/data/hunt-tutorial.js) whose steps and rings lead it, or null: then `win` is the way
//     win     the window the quest is about
//     leads   false: nothing to press (a Level to reach), so it stands in the Tasks list and is never the card on screen until it is finished
//     visit   true: the reward is taken inside that window, so the place is seen
//     pays    [[who, what, qty]]: who 'lead' (the hero that claims) or 'each' (every hero of the account); `what` an item id or a KITS key (by the hero's
//             starting set)
//   KITS     what a KITS key is for each starting set (src/data/start-kit.js STARTER_SETS)
// tests/quests.mjs holds the tables of 3505-account-quests.sql to these rows.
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
const bySet = (f) => Object.freeze(Object.fromEntries(Object.keys(START_BODY).map((s) => [s, f(s)])));

export const KITS = Object.freeze({
  gloves: bySet((s) => TRIM[START_BODY[s]][0]),
  belt: bySet((s) => TRIM[START_BODY[s]][1]),
  /* the first weapon that beats the practice one: at Level 1 the plain weapons have the practice weapons' own damage */
  weapon: Object.freeze({ tank: 'iron_sword', dual_axes: 'iron_hatchets', club: 'iron_warhammer', mage: 'oak_wand', ranger: 'longbow', healer: 'oak_staff',
    javelin: 'iron_javelin', scythe: 'iron_scythe', grimoire: 'oak_grimoire' }),
  dummy: Object.freeze({ tank: 'training_sword_12h_bound', dual_axes: 'training_sword_12h_bound', club: 'training_sword_12h_bound', scythe: 'training_sword_12h_bound',
    ranger: 'training_bow_12h_bound', javelin: 'training_bow_12h_bound', mage: 'training_wand_12h_bound', healer: 'training_wand_12h_bound', grimoire: 'training_wand_12h_bound' }),
});

const row = (id, level, opens, done, way, pays) => Object.freeze({ id, level, opens: Object.freeze(opens), done: Object.freeze(done), card: way.card || null, win: way.win, visit: way.visit === true, leads: way.leads !== false,
  pays: Object.freeze(pays.map((p) => Object.freeze(p))) });

export const QUESTS = Object.freeze([
  row('mill_cellar', 1, [], { fact: 'cellar', n: 1 }, { win: 'hunts' }, [['each', 'gloves', 1], ['each', 'belt', 1]]),
  row('sewer', 5, ['shop', 'storage', 'hunt-party', 'characters'], { fact: 'hunted', arg: 'millrace_sewer', n: 1 }, { card: 'go_below', win: 'hunts' }, [['lead', 'turnip_juice', 40]]),
  row('talents', 6, ['talents'], { fact: 'talents', n: 1 }, { card: 'talent_point', win: 'talents' }, [['each', 'copper_ring', 1]]),
  row('task', 7, ['tally'], { fact: 'task', n: 1 }, { card: 'sewer_task', win: 'tally' }, [['each', 'hunter_necklace', 1]]),
  row('meal', 8, ['skills-trade'], { fact: 'trade', arg: 'cooking', n: 1 }, { card: 'cook_first', win: 'skills-trade' }, [['lead', 'cooked_shrimp', 100]]),
  row('farm', 9, ['farm'], { fact: 'planted', n: 1 }, { card: 'plant_land', win: 'farm' }, [['lead', 'turnip_seed', 12]]),
  row('iron', 9, [], { fact: 'level', n: 10 }, { win: 'hunts', leads: false }, [['each', 'weapon', 1]]),
  row('tower', 10, ['tower'], { fact: 'tower', n: 1 }, { card: 'burning_tower', win: 'tower' }, [['lead', 'tower_key_bronze', 1]]),
  row('hearth', 11, ['hearth'], { fact: 'level', n: 11 }, { win: 'hearth', visit: true }, [['lead', 'big_bones', 50]]),
  row('fish', 11, [], { fact: 'trade', arg: 'fishing', n: 1 }, { win: 'skills-trade' }, [['lead', 'cooked_shrimp', 200]]),
  row('havora', 12, ['havora'], { fact: 'level', n: 12 }, { win: 'havora', visit: true }, [['lead', 'turnip_juice', 60]]),
  row('training', 13, ['training'], { fact: 'level', n: 13 }, { win: 'training', visit: true }, [['lead', 'dummy', 1]]),
  row('house', 14, ['house'], { fact: 'house', n: 1 }, { win: 'house' }, [['lead', 'carrot_seed', 12]]),
]);

/** Windows that open at a Level and have no quest of their own. */
export const LATER = Object.freeze({ market: 15, clan: 15, honor: 15, arena: 15 });

export const QUEST_BY_ID = Object.freeze(Object.fromEntries(QUESTS.map((q) => [q.id, q])));

/** The Level window `id` opens at for an account led by quests, or 0 when it is there from the start. */
export function questWindowLevel(id) {
  const q = QUESTS.find((r) => r.opens.includes(id));
  return q ? q.level : LATER[id] || 0;
}
