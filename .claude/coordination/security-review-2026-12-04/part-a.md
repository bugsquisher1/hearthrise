# Pre-EA Security review, Part A: what a player pays for or trades (2026-12-04)

Reviewer: security-engineer, branch `sec/review-a` at `61f5e6017f` (lane/bench-cut-assembled; contains set/v0.2.144 whole).
Method: every body read on the REPLAYED chain end (`pg_get_functiondef` after all 154 release files), then attacked as PostgREST calls it
(`set role authenticated`, the JWT subject set) on PGlite. Probes and regression files: `.lane-scratch/sec-review-a/` in this worktree
(git-excluded; absolute path `R:\the game\the game\.claude\worktrees\agent-a1b1002812c56122b\.lane-scratch\sec-review-a\`).

## Verdict: GO-WITH-CHANGES

F1 and F3 must land before Part A's surfaces move on the release (the Coordinator checks each against the diff and the guard's exit code).
F2 is recommended, not blocking. No Critical or High finding: no forged client value reaches another player's economy or ranking on the
Part A surface, every money verb re-prices under the server's lock, and every movement is journalled.

## Findings

### F1. MEDIUM, CONFIRMED. Two NPC sale prices: the edge pays the full-data view, the SQL pays the shipped-packs view

- Where: `supabase/functions/hr-accrue/vendor-sell.js:70` (`vendorPriceOf(ITEMS, itemId)`, `catalogue.js:338`) prices `vendor_sell` and
  `vendor_sell_many` over `src/data/loot-sale.js:56` `SALE_FIT_PM`, built from `src/data/grounds/index.js:22` GROUND_PACKS (all nine packs,
  including the unshipped `carters_rest`, `ox_road`, `unmarked_catacombs`, `wyvern_roost`). The SQL doors (`hr_loot_dispatch`,
  `2027-01-23-loot-dispatch.sql:309`; the shop's bids, `hr_shop_view`; the analyzer) pay `hr_hunt_vendor_value`, which
  `tools/gen-hunt-sessions.mjs:803` renders under `tools/pack/whole.mjs` (only the five folded packs). `gen-hunt-sessions --check` compares
  the SQL with the whole view only, so it is green (exit 0, run today) while the doors disagree.
- Exploit: (1) hunt Krell's Hold, Hask's Ford or the Barrows; (2) sell Grave Dust or Gold Bars at the Sell tab, not Dispatch: 19 and 16 gold
  instead of the dialed 13 and 11 (+46%), because the unshipped Catacomb wings (`catacomb_bone_wing`, `catacomb_flooded_wing`, read at
  dial 1000, not their pack's 0.7: a latent data bug for when they ship) also drop them in the edge's data (`vp3.mjs`). (3) Claim a
  tier-6 Tally prize (`hr_tally_pick`: archmage, dragonhide, ember pieces) and Dispatch it: 109 to 429 gold instead of the edge's dialed 76
  to 300 (+43%). Also the §6 class: the Shop shows the SQL bid while Sell pays the edge's.
- Evidence (`reg-F1-vendor-two-views.mjs`, exit 1): `17 of 606 items have two NPC sale prices`, e.g. `grave_dust: Dispatch/shop view 13,
  vendor_sell 19`, `gold_bar: 11 vs 16`, `archmage_belt: 109 vs 76`, `ember_platelegs: 429 vs 300`. Root cause shown by `vp2.mjs` and
  `vp3.mjs` under both views: full view `grave_dust ... catacomb_bone_wing=1000 catacomb_flooded_wing=1000` (no dial), whole view
  `hasks_ford=700 krells_hold=700 muster_barrows=700 pyre_field=700 the_slake=700`; `archmage_belt` is dropped only by
  `carters_rest:the_landlord` (unshipped). No buy-then-sell loop exists (`p4-arbitrage.mjs`, `p4d-cross-door.mjs`: 0 of 20 offers).
- Change required: ONE view for every price both runtimes compute. Either the edge's sale price reads the applied table
  (`hr_hunt_vendor_value`) or the edge bundle builds its catalogue from the shipped packs only (the same `foldedPacks` set the whole
  generators use), so unshipped content never prices a live sale. Plus a standing guard: the replayed `hr_hunt_vendor_value` against
  `vendorPriceOf` in the edge's own module graph (`reg-F1` is that guard; register it with `// ci-step:` and give it a `--mutate`).
  Kill the class: sweep every other table a generator renders in the whole view that the edge also computes (cover units, market floors).

### F2. LOW, CONFIRMED. `hr_offer_send`'s early read is an unbounded, silent "is this name that player's alt?" oracle

- Where: `1121-press-key-first.sql:137-139` (chain end `hr_offer_send`): the typed name is resolved beside a key the caller already
  decided, before the `market_read` budget; only a non-matching name falls through to the budget.
- Exploit: send one real offer to player B under key K; spend the 120-a-minute read budget; then resend K with any name. A name of B's
  account (another hero, the account uuid) answers `replayed` (and the server's name for B); every other name answers `rate_limited`.
  No offer is created and B is not told.
- Evidence (`reg-F2-offer-early-read.mjs`, exit 1): `past the budget a miss answers rate_limited; Orbpab (same account) answers replayed
  to Orboaa; the account uuid replayed`.
- Change recommended: bind the early read to the stored decision without resolving the typed text (store the typed name's canonical form
  in the intent and compare text to text), or spend the read token on the early path too and answer a spent budget alike for every name.
- Same class, Info only: `hr_clan_found`'s decided key returns the clan card before the `clan_create` bucket (40 reads, no token spent,
  `p5-clan-crier.mjs`); the card is public, but 1121's stated property ("no state read for free") does not hold there.

### F3. LOW, CONFIRMED (race played as the house tests play it). `hr_bank_move` never reads its key under the lock

- Where: chain-end `hr_bank_move` (`2027-04-13-bank-move-many.sql:229` reads the key once, before `player_state ... for update` at 260;
  the decision is written `on conflict (user_id, intent_id) do nothing` at 276). Every money verb on this list re-reads under the lock
  (2027-04-19-key-under-lock.sql); this one does not.
- Exploit: a lost-answer resend of one key that races the first press (two tabs, a client retry) waits on the hero's row, then moves the
  stack a second time; the second write of the key is silently dropped. Own goods only, conserved (bag to Storage), nothing minted.
- Evidence (`reg-F3-bank-move-key-under-lock.mjs`, exit 1; the waiting press is the live body with its first key read cut out, as
  `tests/hall-work-buy.mjs` HW-KEY plays it): `F3.hr_bank_move: one key moved 200 ore (first true, raced second true)`. `hr_bank_move_many`
  holds (whole stacks: the raced press finds nothing left, `moved 300`).
- Change required: read the key again under the locks (the house pattern), or claim the key (`insert ... on conflict do nothing`, refuse
  `intent_in_flight` when not found) before the move. A standing rule: replay must be safe on every keyed verb.

## Cleared

| Row | Surface | Why it holds (evidence) |
|---|---|---|
| L-1 | `hr_stamina_refill` | No client or engine role executes it (`permission denied`, `has_function_privilege` false for authenticated, anon, hr_engine) |
| L-2 | Refill steps | Retired by 1058; the only bought time is `hr_time_buy` |
| L-3 | Scaled hunts | No `*scaled*` function, column or baseline row on the chain end (P1); production apply and release note are the Coordinator's |
| N-1 | Hunting blocks (1058) | Per-day 2 from `hr_time_blocks`; forged price `quote_changed`; third block `block_limit`; replay free; old key at a new price `intent_mismatch`; pool never past cap + 2 blocks (P1, 50,400,000 ms) |
| S-23 | Work blocks and the standing rule (1071, 1072) | Four a day, `day_ending` sells only what today can use; the sweep is uncallable by clients, try-locks the same advisory key as `hr_hunt_lock`, keys block n by md5(hero, kind, day, n), re-quotes under the locks |
| S-30 | Work cap across midnight (1075) | Each day's cap counts its own day's `time_buy:work:` shop rows; `bought` is computed in the body, never read from the engine |
| 1090 | Party hunting blocks | Only the caller's own seated heroes (`m.user_id = p_user`); each hero journalled under its own slot and counted against its own cap; all or nothing; key read again under the party row and every hero lock |
| S-7 | Store step (1061, 1062) | The bill is `hr_store_price` at `hr_store_step` from the stored pre-window world; the engine's number is never charged; `gen-store-prices --check` exit 0 |
| S-38 | Store food prices (1081 and folds) | Catalogue rows only; generator check green; no buy-then-sell loop (P4) |
| S-42 | Charge sheaf (1097) | `hr_charge_carry` refuses carry past `c0 + sheaf x buys` and any carry beside a buy; the carry lives on the session's tally only |
| S-43 | Hall works and plan (1098, 1099, 1102, 1103) | Forged price, order, an incomplete hall and the internal take refused (P6); plan off by default, card-gated, sweep and take uncallable by clients; debit via `hr_purse_move` floor 0 under the sink key; journalled `shop` |
| S-44 | Weapon glow (1100, 1101, 1104) | Forged price, skipped tier, junk tier refused; an unowned tier cannot be shown (FK and `glow_not_owned`); one charge a key (P6); no Crowns tier or column exists |
| S-38 | Market reserved offers (1092) | Strangers get `gone` on take and decline and see nothing; price inside [floor, ceiling]; self refused; locked row's ask paid, 4% cut burned; no price-history row; decline returns once; day caps hold (P3) |
| 1123 | Market key first | Pre-check compares intent and slot exactly; `hr_market_place` executable by no role; the edge's gate spends the bucket before the RPC |
| S-40 | Offer nudge (1095) | Payload `{t:'social'}` only; trigger function executable by nobody |
| S-55 | Press key first (1121), `hr_press_decided` | Engine-only; matches user, key, slot and the exact intent (unlock's rung suffix only); grant hygiene clean |
| 1126 | Frame at commit | No client verb, grant or value path; frames built from committed state on the hero's own topic |
| 1128 | Job amount | Owner-only read, `trade_quotes` 30 a minute; `hr_trade_job_start` re-prices under the hero lock and compares `p_fee` |
| S-4 | Clan founding (1041) | Forged price `quote_changed`; exactly 100,000 once; replay free; second found refused (P5) |
| Crier | `hr_crier_send` | Forged price `quote_changed` (P5); ladder per account per day under the sink key; global gap re-checked under `hr:crier`, a lost race rolls the charge back |
| Edge | `shop_buy`, `unlock_buy`, market verbs | Prices from the edge catalogue (shop) or the server row (unlock, market); no offer sells back for more than it costs on either door (P4, P4d); `p_user` impersonation refused off the engine role |
| Grants | Part A tables and verbs | RLS on every new table, no client table privilege; `hr_assert_grant_hygiene()` returns every list empty; no anon money verb |
| GM wall | `market_listings`, `market_sales` | `hr_gm_wall_guard('user_id','reserved_for')` and the sale guard; a walled account cannot make a hero (P3) |

## Residual risks accepted (bounded and journalled)

Gold and items cross between two consenting accounts through reserved offers up to 2,000,000 gold spent and 2,000,000 received per account
per UTC day, and an item worth far more than its floor can be handed over at the floor (RMT delivery); every fill is in `market_sales` with
both accounts, stamped `same_network`, kept 180 days. Hall works are priced at the top living hero (deleting high heroes lowers it at the
cost of their progress). A weapon glow is priced at its hero's own Level (ruled).

## Not covered

True concurrency on PostgreSQL 17 (no local PG17; races judged from lock order and the house key-under-lock model). Production state, the
live edge hash and realtime receive policies (no production access by brief). Crowns (N-2): no code exists; the Steam purchase and
entitlement surface is a hard gate of its own before it is built.
