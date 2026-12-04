# Pre-EA Security review, Part B: what the server grants or makes

2026-12-04, security-engineer, branch `sec/review-b` at the set `61f5e6017f` (it contains `origin/set/v0.2.144`). CLAUDE.md sections 2 and 3.7.

**What was attacked.** The final bodies on the replayed chain (PGlite, all 956 steps through `1128-job-amount.sql`, dumped from `pg_proc`, not read from the migrations), driven as `authenticated` with a JWT claim the way PostgREST sends it. Probes: `.lane-scratch/sec-review-b/probes.mjs` (14 arms, output `probes.out`; the scratch is git-excluded, so each finding below carries its own repro). No production access was used.

## Verdict: GO-WITH-CHANGES

B-1 must land first (freeze a job's and a plot's terms at the decision). B-2 to B-4 are Low; each needs a designer ruling or a small change, and each may be accepted as residual if ruled. No forged client value reaches another player through any Part B verb: every count, price, slot, recipe, crop and name is server-checked, keyed and journalled (cleared table below).

| | Closed | Bounded and journalled | Remains (trigger) |
|---|---|---|---|
| Part B | Forged qty, fee, count, recipe, slot, crop, plot, chest price, names; dupes by replay or a second key; fifth slot; kit or recruit re-claim; cut verbs | Gather jobs and plots mint goods from time (work day, plots, growth); account kit 3,200 gold once an account | B-1 any catalogue re-render under open jobs or growing plots; B-2 a full Storage or bag; B-3 a farming account; B-4 a stale price on screen |

## Findings

### B-1. MEDIUM, CONFIRMED. A job's goods and a plot's harvest are priced by the catalogue at the settle, not at the start

- **Where.** `supabase/migrations/1110-meal-set-makes-a-kit.sql:100`: `hr_trade_job_close` reads `v_out := (select r.out from public.hr_trade_recipes r where r.recipe = j.recipe)` when it settles and credits `sets x v_out` (`:105`). `trade_jobs` (`1073-k1-job-slice.sql:188-214`) freezes the inputs, fee, count, rung and Level, but not `out`. The farm is the same class: `1123-farm-press-tries.sql:83` reads `v_per_try` from `hr_trade_recipes` at the harvest; `account_farm_plots` freezes no `per_try`.
- **Exploit.** (1) Watch a staged or announced re-render of `1063-trade-formulas-catalogue.generated.sql` that raises a recipe's `out` (on 2026-12-02 alone, S-46 moved a meal set from 1 to 146 goods and S-47 a charge set from 1 to 1,500). (2) Before the apply, start the largest count each hero's day allows (Cook Shrimp: count_cap 142 at Level 99 on a fresh day); inputs and fee are taken at the old rate. (3) Collect after the apply: every set lands the new `out`. A plot planted before a re-render of a Pull try's `out` harvests at the new rate. 1123 is itself such a re-render for every plot growing on production when it applies.
- **Evidence.** Probe JOB-OUT-LATE: a 2-set Cook Shrimp job (292 Raw Shrimp, fee 452) collected after `out` moved x10 landed **2,920 Cooked Shrimp** from 292 shrimp. Probe FARM-TRY-LATE: a turnip plot planted at per_try 146 harvested **3 tries x 1,460 = 4,380 turnips** for one seed.
- **Blast radius.** Whole economy: tradeable goods with no input behind them reach the market, once per re-render, scaled by every open job (up to a work day each, four heroes an account) and every growing plot. The reverse (a lowered `out`) silently short-changes players with open jobs.
- **Change required.** Freeze the terms at the decision. `trade_jobs.out int not null check (out between 1 and 10000)`, written by `hr_trade_job_start` from the quoted row; `hr_trade_job_close` credits `j.out` and never re-reads `hr_trade_recipes`. `account_farm_plots.per_try`, written by `hr_farm_plant` and the regrow and replant paths, read by `hr_farm_harvest`. Guard: one arm in `tests/trade-jobs.mjs` and one in `tests/farm-company.mjs` that re-render `out` under an open job and a growing plot and require the start's terms (mutant: the settle re-reads the catalogue). Same class, recommended in the same pass but not required (each is bounded by the count already paid): the bound's catalogue reads at the settle (attempt time, XP an attempt, the yield curve, `quality_live`).

### B-2. LOW, CONFIRMED. The Storage room and the bag's stack cap are not enforced on job and farm credits

- **Where.** `1110-meal-set-makes-a-kit.sql:105` and `:121`: the job settle upserts `account_bank` for the face, returned sets and refunded sets with no `hr_storage_room_fits`. `1079-one-town-work-cut.sql:2994` (`hr_farm_harvest`, and `hr_farm_harvest_replant`) and `1017-tend-the-field.sql:452` (the tend's seed buy) insert bag stacks with no `bank_cap` fuse. The accepted bound is stale: `1073-k1-job-slice.sql:136-137` says "bounded by the catalogue's faces (25 recipes)" and S-27 says 16; the chain now holds **127 recipes, 127 faces and 62 input kinds, 135 kinds in all**.
- **Exploit.** Fill Storage to its room, then run jobs for faces not held: each collect opens a stack past the room, up to 135 stacks, most of the 200 the four chests sell for 672,000 gold and their materials. At 100 bag stacks a harvest of a crop not held adds stack 101 (nine crops; a tend's seed buy adds seeds the same way).
- **Evidence.** Probe CAPS: the bag went 100 to **101** stacks on one turnip harvest; Storage at room 100 held **101** kinds after one Mine Copper job, and a deposit of a new kind was then refused `bank_full`.
- **Blast radius.** Self only. No value is minted and nothing crosses an account, but it erodes a gold sink (Storage chests) and any Crowns storage space (10-premium).
- **Change required (designer picks one).** (a) Refuse a job start whose face or input kinds would open a stack past `hr_storage_room_cap` (`bank_full` at the start, nothing taken), and route a harvest and a tend's seed buy through the bag's stack fuse (`bag_full`, the crop stays ripe). Or (b) rule the overflow and restate S-27's bound in `13-security-list.md` with today's counts. Either way a guard pins the number.

### B-3. LOW, CONFIRMED (numbers). After 1123 the farm is an NPC-gold faucet outside S-33's work-hour bound

- **Where.** `1123-farm-press-tries.sql:83-85` (qty = tries x per_try) against the vendor bids in `1069-gear-phase-b-hunt-sessions-catalogue.generated.sql` (`hr_hunt_vendor_value`: carrot 1, tomato 2, pumpkin 3, goldenroot 4, emberfruit 6). S-33 caps those as gather-job goods, `floor((workBid + inputs) / out)`, a bound per WORK-hour; a plot's tries cost no work-hour.
- **Evidence.** A carrot plot (15 g seed, 6 h, 3 h watered) harvested 2 to 4 tries x 83 = 166 to 332 carrots at 1 g (probe FARM-GOLD, two runs). Expected net with the companion's try: 317 g a harvest, about **1,800 g an hour** on 17 watered plots with no work-hours, beside an estimated 4,800 g an hour for a Level 1 hero on Mill Cellar (`gold_estimate`). S-33 sized the job vendor faucet at 2.7% of hunting's mint; this one is outside that sizing.
- **Blast radius.** Whole economy (gold into purses), bounded by 17 plots, at least 3 h a harvest, the seed price and the 25,000,000 day budget; server-rolled and journalled. Not a forged-value hole.
- **Change required.** A designer ruling with this number. Simplest code side: a raw crop's vendor bid at most its seed price over the goods a seed is expected to yield, or no NPC bid for raw crops (they feed presses and the market).

### B-4. LOW, CONFIRMED (reading). Two gold verbs charge the current price with no shown-price echo

- **Where.** `hr_unlock_buy(p_user, p_slot, p_version, p_intent_id, p_offer_id)`: House deeds and rungs, workers, plots, bag rungs. S-56 raised them (Homestead 26,000, Manor 440,000, Castle 2,500,000). `supabase/functions/hr-accrue/unlock-buy.js:192` binds the version the edge read itself, not the player's; `shop-buy.js:11` likewise takes no price. Their sibling `hr_storage_chest_build` and every money verb since L-1 echo `p_price` and refuse `quote_changed`.
- **Exploit.** None for an attacker: the server's row is charged and a client cannot lower it. The gap is consent: a client showing the pre-apply price is charged the new one.
- **Change required.** Carry the shown price on `unlock_buy` (and `shop_buy`), compare it under the lock, refuse `quote_changed` with the fresh quote, as `hr_storage_chest_build` does.

## Rows cleared

| Row | Attacked | Evidence | Why it holds |
|---|---|---|---|
| S-2 four starter slots | Slots 4, 5, 6, -1 through both doors; the dropped buy verb | SLOT-FIFTH: `slot_not_owned` x3, `bad_slot` x2, `hr_buy_hero_slot` absent | Ownership is `hr_hero_slots` (rows 1 to 3) joined to the account; no hero delete verb exists |
| S-3, 1037, 1097, 1107 start kits | Recreate a slot, the no-name door then the named door, a remade slot | KIT-ONCE: purse 3,200 once, kits `account, hero:0, hero:1`, 2 ledger rows, remake `already_created`; `start-kits.mjs` exit 0 | `account_kits` keyed once an account and once a slot, no client policy; the body and the hero kit pay with the slot's row; the loaded shot is a bag transfer |
| S-6 recruits | Level 4, four names, a 2-D array, duplicate names, Level 400, replay, a second key, a two-hero account | RECRUIT, RECRUIT-TWO: refusals as named, recruits at Level 10 (`max_level`), 3 ledger rows, `recruits_taken`, offer null; `recruit-company.mjs` exit 0 | All or nothing under the account lock; `account_kits recruits` once an account; Level from `hr_recruit_rules`, never the client |
| S-36, S-54, 1120 start food, 1125 | A client call of `hr_start_food`; the bar's food | No client grant on `hr_start_food` | Kit food pays once a slot; the bar's order moves no value; store uses stay priced by `hr_store_price` |
| S-10, S-27, S-28, 1080, 1109, 1128 jobs | Fee -1, +1 and 0; count 0, -3, 100,001 and cap+1; bad and unknown recipe; empty slot; short inputs; a second job; key replay; early collect; stop at once; a whole job by the sweep; a second sweep | JOB-FORGED, JOB-STOP, JOB-FULL: every refusal named and nothing moved; stop returned fee 452 and all 584 shrimp, no goods; 6 sets landed 876 Cooked Shrimp for 876 shrimp; second sweep settled 0; `trade-jobs.mjs` exit 0 (24 arms) | Fee re-priced under the hero lock; inputs all-or-nothing; one open job a hero (unique index); `unique (user_id, idem)`; the seed never leaves (start answer, section, quotes); refund at most the fee, keyed per job. B-1 is the exception |
| S-46, S-47, one input one good, sure rungs | `out` from a client; a recipe cycle; a set sold for more than its fee and inputs | `vendor-shop-arbitrage` exit 0 (127 job goods, 0 violations); `gen-hunt-sessions --check` exit 0; no cycle among 127 recipes | `out` is a catalogue row (check 1 to 10,000); the vendor share is `jobCapped / out`; a sure rung's yield is the catalogue's |
| S-34 bench cut (1079, 1084, 1085, 1086, 1088) | Cut verbs; gold on a town window; orphaned catalogue rows | `hr_recipe_learn` and the bench tax absent; `town_window_gold` present in the final `hr_apply`; recipe inputs and kit lines name no removed item; `one-town-work-cut.mjs` exit 0 | Hallmark and reforge offers are empty; 1085 writes one ledger row a deleted held row. Noted, outside Part B: 3 `hr_castle_items` rows name removed items (castle verbs are hidden) |
| S-35 | Re-cut drops and house materials | Catalogue rows; materials leave through `hr_materials_take` | No verb refunds a material |
| 1094 bag full | A hunt delta past the cap | `hr_apply` refuses `bank_full` on every delta | Holds for hunts; B-2 covers the farm and tend writers |
| S-1, 1017, 1123 farm | A tend one gold under its bill; plots 99 and 5 of 2; an early harvest; key replay; a second key | FARM: `quote_changed` with nothing moved, `plot_cap`, `not_ready`, no double credit, `empty_plot`; `farm-company.mjs` exit 0 | Seeds at the Shop's row under the purse lock; the roll seeded per plant; the Farming XP day fuse 1,000,000. B-1 and B-3 are the exceptions |
| 1127, 1125 Storage draws | A draw for a second hero from one stack; a refused start; a draw a client sizes | `storage-first.mjs` exit 0 | Own Storage to own bag under a tried depot key and row locks; sized by stamina, the hero's own tally and 100,000; a cross-account party Start draws the member's own Storage into its own hero, as its own Enter does |
| Bank moves | Duplicate lines, an extra key, -5, 999,999,999, an empty Storage | BANK-MANY: `bad_items`, `bad_qty`, `qty_clamp`, `insufficient_bank` | The hero lock, then the depot lock, then row locks; whole stacks by the server's count |
| S-14, 1107, 1108, 1120 carry-on | A forged gold; duplicate slots; one stack for two heroes; a refused hero | `carry-on.mjs` exit 0 (22 arms) | `p_gold` compared; each hero is a subtransaction that rolls back its loot sale, Blessing and withdraw; Storage lines planned and withdrawn under the depot key |
| S-13, S-33, S-37 prices and vendor values | Buy then sell; the training fee; the Weighhouse cap | `vendor-shop-arbitrage` exit 0 (20 gold offers); `gold-intents` exit 0; every supply bid at most half its price | `hr_training_start` refuses `quote_changed`; `hr_town_works_give` holds `per_day`. B-3 is the exception |
| S-56 House (1011, 1087) | A chest one gold under; a chest out of order | HOUSE: `quote_changed`, `needs_previous_chest` | A dearer row only burns more gold; an empty `items` map takes gold only. B-4 is the exception |
| S-15 cuts | Every dropped verb; grant drift | No buy-slot, gem, setup-slot, recipe-learn, bench-tax, scrip or bond function exists; `hr_assert_grant_hygiene(false)` returns every list empty | Nothing to call |
| RLS and grants | Every table a client role can touch; Part B tables | All have RLS on; `account_kits`, `trade_jobs`, `company_trade_xp`, `company_stock`, `hero_plans`, `player_intents` have no client policy; bag, Storage and plots are own-read | No Part B body reads `client_state` |

## Not covered

- **True races.** This PC has no PostgreSQL 17 and PGlite is one backend, so these were reasoned, not raced: two sweeps and a Collect on one job (the job row's `for update` and the `settled_at` re-check are the arbiter), four heroes' Storage draws at once, a party Start racing Carry on, a recruit press racing a hand creation. The pg17 job should carry a job-collect race.
- **Production data.** What live accounts hold, and the plots growing when 1123 applies (B-1 pays them at the new rate).
- **The edge.** `vendor_sell`, `shop_buy` and `unlock_buy` were read and judged by `gold-intents` and the arbitrage guard, not a deployed edge.
- **Outside Part B, not reviewed:** `hr_tally_claim` (Tamsin pays through `hr_purse_move`), the GM grant verbs, the castle catalogue.

## Guards run (one at a time, this worktree, at 61f5e6017f)

`start-kits` 0, `recruit-company` 0, `farm-company` 0, `storage-first` 0, `one-town-work-cut` 0, `gold-intents` 0, `trade-jobs` 0, `carry-on` 0, `vendor-shop-arbitrage` 0, `gen-hunt-sessions --check` 0.
