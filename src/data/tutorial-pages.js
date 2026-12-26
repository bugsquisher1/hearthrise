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
  /* the first screen after Create Hero: what kind of game this is */
  to_the_cellar: [page('welcome'), page('your_part')],
  /* the doors of the Mill Cellar (src/data/cellar-lessons.js): the hunt waits */
  cellar_talents: [page('levels', BAR + '[data-coach-hook="level"]'), page('talents'), page('roads', IN('talents', ':is(.itl-map, .rw-roads)'), 'talents')],
  cellar_food: [page('health', BAR + ':is(.hi-vital.is-hp, .hh-vital.is-hp, .hh-hp)'), page('food')],
  cellar_crowd: [page('abilities', BAR + ':is(.hi-gp.is-l, .hb-grid)'), page('spiders'), page('use_crowd', rule('enemies_in_aoe'), 'configure-action', true)],
  cellar_interrupt: [page('gnawler'), page('interrupt'), USE_WHEN],
  /* ...and before the Rat King, for a player whose interrupt waits for a wind-up for the first time there */
  king_ahead: [USE_WHEN],
  /* home from the first hunt */
  recruit_town: [page('report', IN('hunt-summary', '.rp-figs'), 'hunt-summary'), page('party', IN('hunt-summary', '.rn-party'), 'hunt-summary'), page('roles', IN('hunt-summary', '.rn-party'), 'hunt-summary'),
    /* ...or in the recruit window, for a player who pressed Recruit with that page still to read (Tyler 2026-12-25: the window covered it and its Next) */
    page('roles', null, 'recruit')],
  /* the first day in Havora */
  cook_first: [page('heroes', ':is(.it-heroes, .char-strip:not(:has(.it-heroes)))'), page('work'), page('meals'), page('work_time', IN('skills-trade', '.wk-dayw'), 'skills-trade')],
  sewer_task: [page('tasks')],
  /* the first hunting ground the player picks: the Hunts window, part by part */
  go_below: [page('hunts'), page('stamina', ':is(.hi-stam:not(.is-work), .char-strip:not(:has(.it-heroes)) .char-tab)'), page('grounds', IN('hunts', ':is(.hi-map, .hw-hunt-list)'), 'hunts'), page('ground_levels', IN('hunts', '.hw-hunt[data-hunt="millrace_sewer"]'), 'hunts'),
    page('depth', IN('hunts', ':is(.hd-head, .hw-dp)'), 'hunts'), page('risk', IN('hunts', '.hw-stance:not([hidden])'), 'hunts')],
});
