// ════════════════════════════════════════════════════════════════════════
// src/data/tutorial-pages.js — WHAT A SCREEN OR A RULE IS, SAID BEFORE THE FIRST PRESS ON IT (Tyler 2026-12-25: "take this shit step. by. step. so
// someone who has NO IDEA what kind of game this is, can learn it").
//
// A tutorial card (src/data/hunt-tutorial.js) says what to press. The first time a player meets the thing it is about, these pages come first: one idea
// each, with a Next press. Words: src/data/text/coach.js `pg_<id>_t` (title) and `pg_<id>` (one or two short sentences).
//   PAGES[card id]  [{ id, on, win, hooks }] in order
//     on     a selector that must be on screen for the page (inside a window or panel the card's own press opened); none: right away; true: its hooks
//     win    the window the page stands in; none: over the World, once no window covers it
//     hooks  what it speaks about, outlined
// The pages a card no longer opens stay for the tutorial played again (src/shell/coach-replay.js REPLAY).
// A page is shown once for the account (src/session/account-coach.js `read`, 'pg_' + id). Display only: src/shell/coach-pages.js draws them.
//
// PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════
const page = (id, hooks = null, win = null, on = null) => Object.freeze({ id, hooks, win, on: on || (win ? '[data-hs-win="' + win + '"]' : null) });
const BAR = '[data-hs-widget="action-bar"] ', IN = (win, q) => '[data-hs-win="' + win + '"] ' + q;

/* an ability's own condition, lit up in Configure Action once it is set, with why it waits (Tyler 2026-12-25: "need to highlight target is winding up") */
const rule = (test) => IN('configure-action', '[data-cond]:has([value="' + test + '"]:checked)');
const USE_WHEN = page('use_when', rule('target_winding_up'), 'configure-action', true);

export const PAGES = Object.freeze({
  /* trip one: the Talents, the points a first hunt earned */
  talent_point: [page('talents'), page('roads', IN('talents', ':is(.itl-map, .rw-roads)'), 'talents')],
  /* a second ability */
  crowd_ability: [page('abilities', BAR + ':is(.hi-gp.is-l, .hb-grid)'), page('use_crowd', rule('enemies_in_aoe'), 'configure-action', true)],
  /* ...and before the Rat King, for a player whose interrupt waits for a wind-up for the first time there */
  king_ahead: [USE_WHEN],
  /* the later trips home, a lesson each (src/shell/coach-trips.js) */
  cook_first: [page('heroes', ':is(.it-heroes, .char-strip:not(:has(.it-heroes)))'), page('work'), page('meals'), page('work_time', IN('skills-trade', '.wk-dayw'), 'skills-trade')],
  sewer_task: [page('tasks')],
  /* the first hunting ground the player picks: the Hunts window, part by part */
  go_below: [page('hunts'), page('stamina', ':is(.hi-stam:not(.is-work), .char-strip:not(:has(.it-heroes)) .char-tab)'), page('grounds', IN('hunts', ':is(.hi-map, .hw-hunt-list)'), 'hunts'), page('ground_levels', IN('hunts', '.hw-hunt[data-hunt="millrace_sewer"]'), 'hunts'),
    page('depth', IN('hunts', ':is(.hd-head, .hw-dp)'), 'hunts'), page('risk', IN('hunts', '.hw-stance:not([hidden])'), 'hunts')],
});
