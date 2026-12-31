// ════════════════════════════════════════════════════════════════════════
// src/data/text/work.js — THE WORK WINDOW'S WORDS (src/shell/windows/work.js).
//
// One row per sentence or label, read by t('work.<key>'): the Jobs list and what a job stops (src/shell/job-words.js), the work day and
// its bought blocks, the trades' ledger, and the Great Hearth's fuel runs (windows/inventory/bury.js).
// ════════════════════════════════════════════════════════════════════════

export const WORK_TEXT = Object.freeze({
  /* The Havora window's Works tab (src/shell/windows/havora/works.js): the gift buttons and why one is off. {gold} a formatted amount. */
  cats_more: 'More categories',
  cats_back: 'Earlier categories',
  works_give: 'Donate {gold}',
  works_typed: 'Donate',
  works_still_needs: 'Gold Needed: {gold}',
  works_max_today: 'Remaining Daily Limit: {gold}',
  works_give_all: 'Donate All {gold}',
  works_give_needed: 'Donate {gold} to Complete',
  works_give_left_today: 'Donate Remaining Limit: {gold}',
  /* THE COMPANY'S TRADES AND THE HERO'S WORK DAY (1059-company-trades.sql; Tyler 2026-11-22): the ledger's Levels are the company's,
     and each hero's town work stops for the day at its cap (the `work_day` section, as of the server's last settle). */
  company_trades: 'Trade Levels are account-wide.',
  /* {left} on the day's reset: how long until the server's next UTC midnight (src/render/format.js dayLeft) */
  day_left: 'Work Time Remaining: {left}',
  day_done: 'No Work Time left today',
  day_resets: ' Resets in {left}',
  /* A BOUGHT BLOCK OF TOWN WORK (1071-work-blocks.sql, the `time_blocks` section's `work`): 2 h more today, dearer each time, 4 a day,
     sold only while today can still use it whole. And the "buy daily" rule beside it (and beside the hunting block in Services). */
  block_quote: 'You\'ve bought {n} of {max} today. Each one costs more than the last.',
  block_quote_short: 'You need {short} more to buy {hours}.',
  block_used: 'Daily Limit Reached ({max}), Resets in {left}',
  /* the server's day_ending: the work left today plus a block would run past midnight, and a block is today's (audit 2026-11-29 R-10: beside
     "10 h of 10 h" the old words read as a contradiction) */
  block_day_ending: 'The day ends before {hours} more could be used. Resets in {left}.',
  block_buy: 'Buy +{hours} for {price}',
  block_buy_off: 'Buy Work Time',
  block_confirm_label: 'Buy Work Time',
  block_ask: 'Buy {hours} more Work Time today for {price}?',
  block_yes: 'Buy for {price}',
  block_buying: 'Buying Work Time…',
  block_done: 'Work Time added',
  rule_label: 'Daily Work Time Purchases',
  rule_off: 'Off',
  rule_bought: 'Bought today: {n}',
  /* {need} the block's price and the reserve, {reserve} the gold the rule always leaves in the purse; both the server's */
  rule_needs: 'Buys only when the purse holds {need} or more, keeping {reserve} in reserve',
  rule_short: 'Not enough gold to buy. Needs {need} in the purse, so {reserve} is always left',
  rule_setting: 'Saving…',
  rule_on: 'Up to {n} per Day',
  rule_off_done: 'Daily Work Time purchases off',
  /* A skill ledger's unlock line (src/shell/windows/skills.js unlockLine, the Character sheet's combat skills too): the first thing
     the next level opens, and how many more it opens (all of them, with their kinds, are the line's tooltip). */
  skill_next: 'Lv. {level}: {name}',
  skill_more: '+{count} more',
  /* a trade's next job in full, with the work it takes (Tyler 2026-12-20, the fast start: say how far the next recipe is, in hours of work) */
  skill_next_work: '{name} unlocks at Level {level}, about {time} of work away.',
  /* a trade's next job that waits on a ground, not a Level: its name and the Jobs row's own words (skills.js tradeNextLine, QA pass 14) */
  skill_next_gate: '{name} · {gate}',
  /* A job's row (src/shell/windows/work-jobs.js): the trade Level that opens it, named, so it never reads as the hero's own Level (play pass 11-28) */
  row_level: 'Requires {skill} {level}',
  /* THE JOBS LIST (lane/k1-job-slice, 1073-k1-job-slice.sql; src/shell/windows/work-jobs.js): one recipe worked for a whole work day,
     every number the server's quote. The running job's line, its two presses, a row's quote and why a row is shut. */
  jobs_head: 'Jobs',
  /* the running job and when it ends (QA pass 9: its count is TRIES, a word no new player reads, so the line names the job, not the tries) */
  job_now: '{name}: {left} Remaining',
  job_now_landed: '{name}: {left} Remaining. {n} {item} in Storage.',
  job_due: '{name}: done',
  /* past the end on this screen's clock, not yet on the server's: Collect waits for the server's word (audit 2026-12-07 part 2) */
  job_finishing: '{name}: finishing',
  job_wait_left: 'The job isn\'t finished. {left} remaining.',
  job_wait_server: 'The job is finishing. Collect in a moment.',
  job_none: 'No job running',
  job_collect: 'Collect',
  job_stop: 'Stop',
  /* the two presses' tooltips: Collect waits for the end, Stop is the early exit */
  job_collect_tip: 'Ready when the job ends',
  job_stop_tip: 'Keeps finished items and returns unused ingredients and fees.',
  /* over the Jobs list while this hero could start one (src/shell/job-words.js jobHoldWords) */
  job_holds: '{name} can\'t hunt while this job runs.',
  job_holds_party: 'Your party can\'t hunt while {name} works.',
  /* the three lengths beside the Amount (windows/work-jobs.js spanCount) */
  job_span_label: 'Duration',
  job_span_day: 'All day',
  job_start: 'Start',
  /* a job row's tries to start, the whole quote until one is picked (QA pass 15: Smelt took every Copper Ore) */
  job_amount: 'Quantity',
  /* ...and what it counts, under the box (QA pass 16 A: "143" beside "Makes about 20,878" had no unit): a kit's batches, any other row's times */
  job_amount_batches: 'Quantity in Batches',
  job_unit_batches: 'Batches',
  job_unit_times: 'Times',
  /* a kit that uses nothing (Pull Turnips): its batch, the Amount's unit */
  job_batch: 'A batch is {per} {item}',
  /* every count names its good, {item} the row's goods (QA pass 15: "Makes about 20,878" named no Turnips) */
  job_quote: 'Makes {count} {item}. Takes {hours} and costs {fee}.',
  job_quote_free: 'Makes {count} {item}. Takes {hours}.',
  /* the server's expected goods (1109 made) when they differ from the tries: a miss makes nothing (QA pass 9: "Makes about 107 from 143
     tries" read as jargon; "about" says a try can miss) */
  job_quote_about: 'Makes about {made} {item}. Takes {hours} and costs {fee}.',
  job_quote_about_free: 'Makes about {made} {item}. Takes {hours}.',
  /* a kit (a meal set 146 bites, a rune set 1,500 casts, each about one hero's hunted hour; lane/kit-sizes): the goods and the hunting
     they cover, {hunt} like "8 h" (QA pass 9) */
  job_quote_kit: 'Makes about {made} {item} ({hunt} of hunting). Takes {hours} and costs {fee}.',
  job_quote_kit_free: 'Makes about {made} {item} ({hunt} of hunting). Takes {hours}.',
  /* the shut rows past each trade's next unlock, and the rows whose ground is far above every hero, folded (QA passes 8 and 9) */
  jobs_more: '{n} more jobs to unlock',
  /* a job's line in the Jobs list (work-jobs.js pickWords): the running job's, and an open job that costs nothing */
  jobs_working: 'Working',
  jobs_free: 'Free',
  pick_time_free: '{time}, free',
  pick_time_fee: '{time} for {fee}',
  /* the time counts the blocks the standing work rule will buy (1109 rule_ms) */
  job_quote_rule: 'This estimate includes the Work Time you buy each day.',
  /* the time left fits no try of this job (1109 work_cap need_ms) */
  job_time_short: 'Requires {need} of Work Time ({left} left)',
  job_needs: 'Requires {trade} {level}',
  job_needs_have: 'Requires {trade} {level}, now {have}',
  /* a band opens with a depth record on a ground of that band or deeper: the first of those grounds, or none of them open in this build */
  job_band_at: 'Hunt {ground} first',
  job_band: 'Not Available Yet',
  job_short: 'Missing Materials',
  job_short_of: 'Needs {need} {item}, have {have}',
  job_held_by: '{name}: {qty}',
  job_fetch: 'Move to Storage',
  job_fetching: 'Moving…',
  job_fetched: 'Moved to Storage',
  job_short_item: 'Not enough {item}',
  job_fee: 'Cost: {fee}',
  job_fee_short: 'Cost: {fee} ({short} short)',
  /* over the rows while this hero's job runs: why every Start is off (QA pass 10) */
  jobs_one: 'Stop the current job first.',
  job_day_used: 'No Work Time left today',
  job_shut: 'Not open yet',
  job_inputs: 'Uses {list} each',
  /* an imbuement's job: what it will do for this hero, before it is made (shell/imbue-words.js imbueJobLine) */
  job_imbue: '{effect} Lasts {hours}h of hunting',
  /* a kit's try lands {per} of its goods (QA pass 9: "each" beside "Makes about 1,095" had no unit): "Uses 1 Raw Shrimp per 146 Cooked Shrimp" */
  job_inputs_kit: 'A batch of {per} {item} uses {list}',
  /* where the goods went (QA pass 7: cooked food sat in Storage while hunt prep said none left) */
  job_last: 'Last job: {made} {name} in Storage (+{xp} {trade} XP)',
  /* a job stopped before its first set ({name} the job's): nothing made, its fee back (src/shell/job-words.js nothingMadeWords) */
  job_last_none: 'Last job: {name} stopped, fee refunded',
  job_last_none_bare: 'Last job: {name} stopped',
  job_last_fine: '{n} Fine',
  job_last_master: '{n} Master',
  /* why a job made fewer than its count (src/shell/job-words.js shortfallWords): a miss lost its set, a set never started came back with its fee */
  job_failed: '{n} failed',
  job_unstarted: '{n} not started',
  /* what a job took and from where (src/shell/job-words.js tookWords, backWords) */
  job_used: 'Used {list}',
  job_used_from: '{n} {item} from {from}',
  job_used_split: '{n} {item} ({bag} from the bag, {storage} from Storage)',
  job_from_bag: 'the bag',
  job_from_storage: 'Storage',
  job_back: '{list} back in Storage',
  job_back_item: '{n} {item}',
  job_starting: 'Starting…',
  job_started: 'Job started',
  job_collecting: 'Collecting…',
  job_collected: 'Collected',
  job_stopping: 'Stopping…',
  job_stopped: 'Stopped',
  job_gone: 'Already collected',
  /* the list's own lines over the rows, while its last read was refused or lost (every Start is off until the next one) */
  jobs_fast: 'Updating job prices…',
  jobs_lost: 'Couldn\'t load job prices. Retrying…',
  /* A HERO AT A JOB DOES NOTHING ELSE, AND A HUNTING HERO STARTS NONE (src/shell/job-words.js): what the press says while it is off, and the
     hero's line in the strip and the roster */
  doing: 'Working: {name}',
  doing_due: 'Job done: {name}',
  block_job: 'Your job ({name}) is still running. Stop the job first.',
  block_job_on: 'Already at a job',
  block_job_any: 'One of your heroes is at a job. Stop the job first.',
  block_member: '{who} is at a job ({name}). Stop the job first.',
  /* two or more of them, and the press beside the line that stops every job on it (windows/hunts.js): a Stop loses nothing, the goods made stay and
     the rest comes back with its fee (1073 hr_trade_job_close) */
  block_members: '{list} are at jobs. Stop their jobs first.',
  block_stop: { one: 'Stop Job', other: 'Stop {count} Jobs' },
  /* the other way out: the rest of the party hunts, the heroes at jobs leave it and work on */
  block_without: { one: 'Start Without {name}', other: 'Start Without {count} Heroes' },
  block_without_why: { one: '{list} is working.', other: '{list} are working.' },
  block_without_tip: 'Working heroes will leave the party and keep working. Invite All brings them back.',
  /* the same job once it is finished: nothing is lost, the press puts its goods in Storage (town review: "Stop the job first" on a finished job) */
  block_job_done: '{name} is finished. Collect the goods before starting a hunt.',
  block_member_done: '{who} finished {name}. Collect the goods before starting a hunt.',
  block_collect: { one: 'Collect Goods', other: 'Collect Goods ({count})' },
  /* a member's start held by the party leader's job (QA pass 8): whose job it is and the way out */
  block_leader: 'Your party leader {who} is at a job ({name}). Leave the party to go alone.',
  block_hunt: 'Leave the hunt first',
  block_busy: 'Stop the job first.',
  /* A JOB THAT ENDED ON ITS OWN, told once (src/shell/town-news.js, the server's result), and the away card's line (src/shell/away-work.js) */
  done_job: '{who} finished {name}. {made} {item} went to Storage (+{xp} {trade} XP).',
  done_job_plain: '{who}: {name} done',
  away_job: '{who} at work: {name}',
  away_job_made: '{made} {item}, +{xp} {trade} XP',
  away_job_left: '{left} left',
  away_job_done: 'Job done',
  job_show: 'Show job',
  /* THE WORKSTATIONS AND THE TOOL (src/shell/windows/work-bench.js, shown while the server sends its `work`; 1502-work-benches.sql): the tiers and
     the lines the new Work screen says too, one wording for both */
  bench_cooking: 'Kitchen',
  bench_smithing: 'Forge',
  bench_woodcrafting: 'Workshop',
  bench_runecutting: 'Library',
  bench_tier_1: 'Rustic',
  bench_tier_2: 'Sturdy',
  bench_tier_3: 'Artisan',
  bench_tier_4: 'Masterwork',
  bench_tier_5: 'Hearthforged',
  bench_name: '{tier} {bench}',
  bench_speed: '+{pct}% speed',
  /* the next tier's recipes the account's hunting grounds allow today, beside the ground that opens more (1800-tools-wear-from.sql) */
  bench_usable: 'Recipes usable now: {n} of {all}',
  bench_buy: 'Buy for {gold}',
  bench_ask: 'Buy the {name} for {gold}?',
  /* the materials stand in the table above it */
  bench_ask_goods: 'Buy the {name} for {gold} and these materials?',
  bench_gold: 'Gold',
  bench_goods: 'Materials',
  bench_required: 'Required',
  bench_owned: 'Owned',
  bench_missing: 'Missing',
  bench_confirm_label: 'Workstation',
  bench_buying: 'Buying…',
  bench_bought: '{name} bought',
  job_bench: 'Requires {name}',
  tool_left: '{name}, breaks after {time} of work',
  /* a new company's tools: no job wears them until a hero is there */
  tool_new: '{name}, unbreakable until hero Level {level}',
  /* on hover: what happens once a tool wears (1800, 1523): the next start replaces it */
  tool_later: 'From hero Level {level}, this tool breaks after {time} of work. The next job then takes a new one from Storage or buys one for about {gold}.',
  tool_next: 'When this tool breaks, the next job takes a new one from Storage or buys one for {gold}.',
  tool_replaced: '{name} replaced at start for {gold}',
  tool_replaced_n: '{n} {name} replaced at start for {gold}',
  tool_stored: '{name} taken from Storage at start',
  tool_stored_n: '{n} {name} taken from Storage at start',
  tool_mixed: '{stored} from Storage, {bought} {name} bought at start for {gold}',
  /* the fitting a trade's tool takes (1693-tool-fittings.sql) */
  fit_label: 'Tool Fitting',
  fit_none: 'None',
  fit_option: '{name}: {effect}',
  fit_success: 'up to +{pct}% success',
  fit_rate: 'success rate up from {from}% to {to}%',
  fit_xp: '+{pct}% trade XP',
  fit_left: '{time} of work left',
  fit_left_n: '{time} of work left, {n} in Storage',
  fit_any: 'fittings',
  fit_out: 'No {name} in Storage',
  fit_idle: 'Not used on a job that never fails',
  fit_setting: 'Changing the fitting…',
  /* a job's 'Why do this?' (src/shell/windows/work-why.js): the plain reason, then the numbers */
  why_head: 'Job Value',
  why_cost: 'Cost per 100',
  why_cost_free: 'Work Time Only',
  why_shop: 'Shop Price per 100',
  why_bid: 'Shop Pays per 100',
  why_feeds: 'Used In',
  why_hunt: 'Hunt Time per 100 Units',
  /* the running job, picked (work-iron.js patchRun): its time left and what it already put in Storage */
  ir_left: 'Time Left',
  ir_stored: 'In Storage',
  why_use: 'Used For',
  /* a Masterwork against what the heroes wear (shell/made-better.js, work-iron/who-gains.js): no hero gains, no hero can wear it, and a worn Rare it beats once Carry Over has moved the Traits */
  made_none: 'No Upgrades',
  made_nobody: 'No Eligible Heroes',
  made_carry: 'Upgrade with Move Trait',
  made_carry_for: 'Upgrade for {hero} with Move Trait',
});
