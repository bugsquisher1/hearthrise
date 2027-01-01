#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/hunt-sessions-settle.mjs — THE HUNT INSTANCE SETTLE (lane S1;
// HUNT_SCREEN_SPEC §1.1 engine contract, §1.3, §3.4, §3.8-3.10; ruling
// HR-2026-10-14 §2 / §4).
//
//   node tests/hunt-sessions-settle.mjs            the guard
//   node tests/hunt-sessions-settle.mjs --closed   every arm with the game CLOSED
//   node tests/hunt-sessions-settle.mjs --mutate   every planted defect must be CAUGHT (the engine mutants run JS_SLICE to a
//                                                  child process, --js-part=a:b, so no heap holds 147 copies of the engine)
//
// The settle is supabase/functions/hr-accrue/hunt-settle.js (read → engine →
// hr_hunt_apply_instance). A hunt is a WORLD (src/core/hunt/*): every hero of
// an instance — solo is a party of one — is a unit, stepped by the ONE loop
// (src/core/combat-sim.js simulateHuntInstance) and paid by
// src/core/hunt-rewards.js. The DB arms drive the settle's exported pieces
// (readHuntSettle / proposeHuntSettle / commitHuntSettle, and settleHunt
// whole) against the real replayed chain (PGlite, as hr_engine), on a fixture
// GROUND (the hunt-core h1 ground, installed as mill_cellar's — no ground ships
// yet), choosing each window's end the way the world tick's clock would.
//
// ARMS (ENGINE — no database)
//   TICK-2     no away, no presence: the hunt files read no presence / cap /
//              away / receipt and none of the deleted-outright names; an
//              instance window is byte-identical under every presence- and
//              away-era input.
//   VERB-SAVE  a purchase during a hunt that another door saves between the verb's read and its settle commits at the version and on
//              the character that settle read (it was refused version_conflict, "Your hero changed").
//   SEED       HMAC-SHA256 keyed by the instance secret, distinct per swing /
//              domain / instance / secret, FNV-collision-proof; an unseeded
//              instance swing is refused.
//   ONE-PATH   the C2 single-foe path and its bar are GONE (spec §1.1
//              one-path table): runActionBar, pickHeal, spendFromBag,
//              pickSpawn, the single-foe swing, the hs.pull cycle, presses,
//              src/core/hunt.js (STANCES / Vigour) — and combat-sim.js < 600 lines.
//   MAXHP      a Level gained in the window raises max HP from the next swing, and never
//              lowers it (max HP is derived from Level and armour, src/core/vitals.js).
//   WEAKNESS   a basic swing is priced against its monster: the weapon type it is weak to
//              and a bane on its class hit harder, and one that dodges better is missed more.
//   CRIT       crit is gear and buffs: critical hits land, at their chance's rate and half again as hard, and write no ledger row of their own.
//   EVENT-IDS  every playback event has a stable id (<atMs>.<k>) and its server
//              instant, identical however the windows are cut.
//   BUFF       a hunt READS the timed buff queue (fires none): a live buff pays,
//              an expired one does not, one ending mid-window pays the same cut or not.
//   STAMINA-RULE  the pool drains 1:1 hunting, rests 1:1 to the character's
//              cap (10 h free / 12 h premium, Tyler 2026-11-22, one data row), a five-swing pool
//              ends `stamina` after five, a knocked-out hero RESTS.
//   SUPPLY-RULE  the one resolver: own stock first (free, the smallest that
//              covers), then the store at catalogue price under the default
//              `switch`, never under `end`; a store row restores ITS amount;
//              a dry purse ends `gold_out`; the coins a kill drops reach the
//              purse; sell-to-cover sells junk only, cheapest first, above the floor.
//   ECON-1     a fresh melee hero (0 gold, the kit's food) hunts a T1 hour on store
//              drinks without gold_out; its kill coins pay every drink.
//   SPLIT      party-split.js: gold even with the remainder one coin each from a seat that
//              moves with the kill, common items round-robin; a two-hero hunt pays both, neither
//              more than its share plus the remainders; four heroes on small-coin kills take even
//              coin, no seat favoured. THE RARE ROLL (Tyler L8): a rare unit goes to
//              the highest 1-100 roll, a tie re-rolls among the tied, a winner waits
//              until everyone in the instance has won (a leaver dropped, a joiner
//              eligible), solo draws no die, commons keep the round-robin; a party's
//              rares go to the same heroes however the windows are cut (the
//              rotation rides the world), each with its `rare_roll` event.
//   RARE-DROP  a carrier's rare dropped in a settle is a rare_drop world event naming its hero (the
//              timeline's alert, float and log line) and a hints.rare_drop on that hero's session, cut or not.
//   DEATH      a killed hero DIES (Tyler 2026-10-19): one death row, no recovery
//              line, the hunt ends `died` at its next boundary, the hero walks home
//              at full HP, the death is priced on its Level and combat skills; the
//              same death cut into windows (ATTENDED) as in one span (AWAY).
//   PARTY-DEATH  one member dies: it alone goes home (lane/bag-full-party: a death sends only that hero home, hunt-sessions.js
//              ENDS_ALONE; 12-targets 2.4); the other, its box on, pays nothing for it and hunts on.
//   PARTY-LEAVE-RULE  ALL COME HOME (1093-party-rule.sql): a member runs out of stamina; every ticked other
//              ends `party_member_left` at its boundary (keyed before it or after), paid to it;
//              an unticked one hunts on; an own end keeps its reason; two ticked heroes end
//              once each; the same however the windows are cut; a read with no box is off. A Leave is
//              never a trigger (lane/leave-one-hero, LEAVES_ALONE): the ticked rest hunt the whole span.
//   PARTY-FALL-RULE  WHEN A HERO DIES OR FILLS ITS BAG (1913-party-fall-together.sql), the engine alone; PARTY-FALL the same through the
//               chain, both paths, and who each ended hunt names.
//   PARTY-TOTALS  an ended hunt's party figures stand as that hunt left them (2127-party-totals.sql), both paths: the analyzer's `party`, the
//               room's clock and the report's seat names, while the rest of the party hunts on and another hero takes the seat.
//   PARTY-LEAVE-DEATH  a death sends no partner home, ticked or not, nor a ticked hero walking in at its instant; nor does a
//              leave at the death's boundary (LEAVES_ALONE).
//   QUIVER     every ranged basic looses one shot of the loaded ammo; a
//              40-arrow bag under `end` fires 40 and ends ammo_out.
//   RUNE-SPEND a staff's basic never buys a store rune; spent runes never end a
//              default hunt and the caster swings on, bare; a slot naming Blood
//              Runes with Air loaded lands Blood-loaded's blows; an unaffordable
//              store-rune spell never ends the hunt; one span == cut windows.
//   IGNORE-AIMS  a food or heal slot ignoring every monster still fires (the same
//              hunt as no ignore list); an attack ignoring them never does.
//   SPELL-CONTENT  Bind Wounds heals only the hurt, Protective Ward shields an ally,
//              Pestilence marks with one stack, a Greater Mend aimed at
//              yourself heals its caster; one span == cut windows.
//   WORLD-BOUND  a four-hero party's world stays inside world_max_bytes on the
//              compact form; world-state refuses one past it.
//   FENCE      a hunter is never priced by the old path (hunt_open), a combat
//              pointer with no hunt by nothing (hunt_required).
//   DEATHXP-RULE  a death costs DEATH_XP_LOSS of the total Level XP and can take a Level, never
//              below Level 1 (Tyler 2026-11-09); each combat skill loses it of its progress, never a level.
// ARMS (DATABASE — the replayed chain)
//   TICK-1     N tick windows (90 s) and odd cuts == ONE window, through the
//              database: the character, the session, the bag, the tally, the
//              ledger sums, the timeline, and the instance WORLD itself.
//   DEATHXP-SKILL  the death prices every combat skill the catalogue holds, not a weapon list: a hero part-way into a Ranged
//              its sword fight never trains dies and the death prices it (DEATH_XP_LOSS of its progress, never a level), the same
//              with the browser closed (the tick's windows) and the hunt viewed (a player's irregular instants), and the
//              bank says so (the arm was Inner Flame's until that skill retired, lane/cloud-retire-flame-skill 2026-12-05)
//   DEATHXP-BLESS  the ONE Blessing cuts a death by its cut (lane/level-costs, 2026-11-22; src/data/blessings.js
//              BLESSING): the data row and hr_level_costs after the chain; a hero holding it dies with the browser
//              closed and with the hunt viewed, each door debits the share less the cut, the death log names the
//              one Blessing and what it kept, and it is used up
//   BOTH-PATH  a hunt with a death settled at a player's irregular instants writes
//              what the tick's windows write.
//   BOTH-PATH-MIDNIGHT  the same on a pinned server clock, a second death of the day at 23:59:40: the browser closed,
//              its window closes after midnight; the hunt viewed, before it. Its day row is its own instant's day,
//              the lifetime row moves with it, and both paths write the same rows (run 41149723847).
//   NO-DODGE   a death cannot be stepped around inside the exit window: a leave sent three
//              seconds before it still ends the hunt `died` at that swing, the same death row
//              and end as with no leave (1191-leave-one-hero.sql; LEAVE-VIEWED / LEAVE-CLOSED pin the clock).
//   LEAVE-VIEWED / LEAVE-CLOSED  A LEAVE LANDS IN ABOUT 5 S AND TAKES ONLY ITS HERO (lane/leave-one-hero; Tyler 2026-12-08),
//              one path each, on a pinned clock through hr_hunt_leave: a party of four under All come home, four Leaves one
//              by one, each ends `left` at its own close and the rest hunt on until the last; every close is on the swing grid
//              4 to 6 s past its press and the hunt ends there (5 s +- 2; viewed, the browser's closing ask too); a doomed
//              hero's Leave 3 s before its death still dies there, and 20 s before it walks out (the window is the short one).
//   NO-DODGE-LEVERS  the same for every mid-hunt lever that moves a fight (1005-lever-horizon.sql, 11-19 server audit
//              row 3), on a pinned server clock: a Blessing bought, the stance set and a setup switched 19 s before a
//              death the viewer's seeds showed each leave that death exactly as it was, with the hunt viewed and with
//              the browser closed (the Blessing stays held, unused). CONTROL: each lever pulled a minute earlier lands
//              after its horizon and moves the death (the deferral is not a drop).
//   FLUSH-HORIZON  the flush (lane/c-settle-flush, 1052-settle-flush.sql): a viewed poll that CONFIRMS through the shipped edge saves
//              only at the 90 s flush or at once on a death, Level, end, pending leave or rare drop (flushDue, each reason pure), and
//              its unsaved check moves no row and sends no track; a Blessing, the stance and a setup switch pulled after it
//              (seeds past the death shown, the save 19.5 s old) each leave the death as it was, the hunt viewed (a forced save
//              between) and with the browser closed. CONTROL: the confirm door alone writes what 10 s saves write. (A Leave
//              lands in its exit window since 1191-leave-one-hero.sql, Tyler 2026-12-08: LEAVE-VIEWED / LEAVE-CLOSED.)
//   WATCHED    the watched stamp (lane/watched-stamp, 1060-watched-stamp.sql): every viewed ask marks the hero's numbers at its
//              read, its own instant; the tick marks nothing; a return whose goodbye was lost is judged from the last viewed ask's
//              mark, the hunt viewed and with the browser closed in between; the return's first ask keeps naming the absence's mark.
//   PARITY     the tick door, the player's door and the composed pieces write
//              the same rows for one window.
//   OWN        own food is eaten first: one supply_own row a settle, gold 0, the
//              bag debited by exactly the units used; the store untouched.
//   OWN-DRINK  an own crafted drink is spent the same way, with the browser closed
//              (the tick's door) and the hunt viewed (the player's door); one past the
//              bag is refused bag_short.
//   CARRY-IN   carry in mid-hunt (Tyler 2026-11-02; 2027-02-21-hunt-carry-in.sql): Cooked Shrimp carried from the
//              bag into a hunt the store was feeding are eaten before the store, the same rows with the browser
//              closed and the hunt viewed. THE RACES, every order the locks admit: a carry between a settle's read
//              and its commit (that window neither spends nor loses it; the next spends it first); two carries at
//              once (two keys add up, one key moves once); a carry racing the end (the end's close gives it back
//              whole; after it, no_hunt; a pending Leave, hunt_leaving).
//              CARRY-HORIZON (1129-carry-horizon.sql): the carried units wait on a pending line and land at the seed horizon, so
//              no window starting before it eats one, and a carry racing the end comes home off that line.
//   CARRY-IN-IDEM  a second apply of 2027-02-21-hunt-carry-in.sql is byte-identical (bodies, grants, baseline row).
//   HUNT-EQUIP an upgrade put on in a hunt (Tyler 2026-12-06; 1175-hunt-equip.sql hr_hunt_equip): a sword for the worn sword and a heavy
//              helm into the empty slot leave the bag at the press and go on at the seed horizon, the browser closed and the hunt viewed
//              (the same rows): every window short of it reads and plays the old set and stops there, every one from it the new. A bow
//              for the sword (another type) and a take-off alone are refused, moving nothing. A press between a read and its commit
//              lands nothing early; one key moves once; a slot on its way takes no second piece; an end first brings the piece home.
//              The bag's own lines (src/shell/gear-gate.js huntSwapRefusal) answer every rule as the server does (a parity matrix).
//   HUNT-EQUIP-SEC what the hunt's swap rules protect, measured on it (Security review of S-83): a whole plate set pressed 8 s and 2 s before
//              a death the seeds showed still dies there and comes home whole, both doors (CONTROL: the plate worn from that instant lives);
//              a worn Rare replaced in a hunt, by another helm or by a plain one of its own base, goes back to the free pieces and its base never
//              reaches the bag; a two-handed weapon on its way takes no shield after it; a bow never becomes a crossbow. Mutants: lands at the press, the rules blind to the pieces
//              on their way, the plain one read as already worn, the Rare's base to the bag, the Rare left worn.
//   HUNT-EQUIP-RARE a Rare and a Signature put on in a hunt (Tyler 2026-12-21; 1490-hunt-equip-pieces.sql), the browser closed and the hunt
//              viewed: held at the press, the engine's input holds neither before the seed horizon and both from it; worn at the landing, no copy
//              of a base made; an end first frees them. Mutants: the hold never set, the landing leaves the piece free, its base to the bag.
//   CARRY-HORIZON  a death the viewer's seeds showed cannot be dodged by a carry (Security 2026-12-04 C-1, part-c-probes/p06): on one
//              set of dice a Bold hero dies at D; 40 Cooked Shark carried 2 s before D still die at D, end `died`, eat no carried
//              shark and come home whole, with the browser closed and the hunt viewed. Mutants: the landing ignores lands_at; lands_at = now().
//   RUNE-TRUTH  a spell slot is struck exactly when the engine would not cast it (2027-02-21-hunt-carry-in.sql): runes packed
//              at Enter read ready and are spent (the false strike); runes left in the backpack mid-hunt read struck and are
//              not, until carried in; a tier above the hero's level in the SPELL'S skill is rune_level and casts nothing; a
//              higher tier it has unlocked casts. Browser closed and hunt viewed write the same rows.
//   RUNE-LADDER  the rune ladder (Tyler 2026-11-05; 2027-03-08-rune-ladder-slots.sql): a slot naming a store rune of any tier, no carried rune: the server
//              reads it usable, the engine buys exactly that row, the ledger's price is the view's and Configure action's, the debit is qty x price, browser
//              closed and viewed write the same rows. Under the tier's level it reads store_level, casts nothing and buys nothing, never Plain. Another
//              family's row is refused bad_store. A saved Plain slot reads and spends as before; its rule id is the md5 of what the
//              door stores (its rune supply too, since 2027-03-24-rune-supply.sql) and does not move when it is saved again.
//   RUNE-LADDER-IDEM  a second apply of the five 2027-03-08-rune-ladder files, in order, self-checks included, is byte-identical: bodies, grants, the store's rows, the bids.
//   RUNE-SUPPLY  rune supply per slot (Tyler 2026-11-08; 2027-03-24-rune-supply.sql), the server settle only, browser closed and viewed
//              writing the same rows: a slot that says nothing reads every rune of its family ticked and the shop's tier-1 rune
//              bought; it casts its carried runes first, buys none while one is left, then buys every cast at the catalogue price
//              and hunts on; one settle key charges once. A slot set to "Leave the hunt" casts only the runes it ticks, buys
//              nothing and ends runes_out, re-proved by the server (none packed: the view says runes_out and it leaves at once); a forged
//              runes_out (its runes left, or a buying slot) is refused end_not_proven.
//   NO-FIGHT   a hero who can't fight goes home (designer 10-31): a bare bow with the store shut ends no_fight at its hunt
//              start + the limit's minutes, a town-side automatic end, nothing bought, browser closed and viewed; the
//              database refuses that end before the minutes and with a kill in its window.
//   NO-KILLS   the no-kill end's proof (1096-no-kills.sql, the designer's B-08): the database refuses a no_kills end before
//              its minutes (a bare bow, no kill in the window) and after them with a kill in the window. The engine's end,
//              both paths, is tests/hunt-core/no-kills.mjs and tests/hunt-live.mjs LV-NOKILLS; the honest end, 1096's §4.
//   STORE      an empty bag under the default switch buys from the store: every
//              unit journalled supply_buy at its row's price at the hero's Level
//              (off the Danger scale, 1062-store-step.sql; the scale's depth is
//              tests/store-step.mjs SS-BILL), the gold
//              moved = coins − store gold, the tally's Waste carries it; under
//              `end` the store sells nothing.
//   END        under `end`, a dry essential heal line ends the hunt heals_out.
//   BAG-CAP    a full bag ends the hunt (1094-bag-full-ends-hunt.sql; audit pass 2 B-05): the drop that takes the last
//              space ends it bag_full, the bag never passes its cap, nothing is refused or forfeited, with the browser
//              closed and the hunt viewed; a forged hunt delta past the cap is refused bank_full. The fire dark: the
//              settle's proof counts the bag with nothing burned.
//   BAG-CAP-GROWS  the bag's next size bought during a hunt goes through at its price, and the hunt fills it from the next window on, both paths.
//   BAG-ROOM   a full bag sends its loot to Storage and hunts on until both are full (2580-hunt-loot-to-storage.sql): both paths end at one instant
//              with the same loot; every unit is in one place; a commit sent twice, and Storage filling midway, neither double nor lose one.
//   BAG-CAP-LIT  the same proof with the fire lit (1169-bag-full-burned-kinds.sql; Security 2026-12-06 S-75 R-1): the kinds
//              this window's walk burned count, "the fire was lit" proves nothing. Bone Chips burned to zero take the engine's
//              last space and the hunt ends bag_full, both paths; a forged bag_full on an empty lit bag is end_not_proven.
//   BAG-CAP-PARTY  one full bag never ends the party's day (lane/bag-full-party, QA pass 18 P1-1): under the unsaid All come home
//              the full bag's seat ends bag_full and the other three hunt on, kill on and are told, both paths, the same rows.
//   DEAD-WRITES  a settle journals no renown row and leaves the mark alone; the collection counter
//              (stat ev:loot:<item>) is stored only while `collection_log` is on for the account, and then
//              counts exactly what dropped (2027-03-30-dead-writes.sql). Both doors.
//   HOME-WHOLE every end sends the hero home whole (designer 2026-10-29): a hero hurt
//              when a Leave, stamina, supplies or gold ends its hunt is stored at full
//              HP, the envelope draws full HP and mana in town, its next hunt enters
//              full; with the browser closed (the tick's door) and the hunt viewed
//              (the player's settle door and its own answer).
//   STAMINA    the pool through the database; the cap follows premium (free
//              8 h, premium 12 h at the window); a tampered pool is refused.
//   RESUME     an automatic end resumes the last activity after the walk home (gathering, as ever). A BENCH
//              (Tyler 2026-11-15, 2027-04-24-bench-resume.sql) resumes only if it was running when the hunt
//              started, for the count it still had to make then: the smaller of the run's count and what the
//              bag plus Storage could make at Enter, never the hunt's loot; the engine then spends exactly
//              that. Dry at Enter, emptied by the end, or not running at Enter: idle, and the row says why.
//              A change of ground keeps the count. A death, browser closed and hunt viewed, the same rows.
//   RESUME-IDEM  a second apply of 2027-04-24-bench-resume.sql is byte-identical (bodies, grants, the column).
//   ITINERARY  when the hunt ends (Tyler 2026-11-15; 2027-04-25-hunt-itinerary.sql): the hero's choice, stored by the real
//              verb and frozen on the hunt at Enter, is what an automatic end runs, both doors, the same rows: back to the
//              job (a bench the client's own Stop ended a moment before Enter comes back with the count it had then, and the
//              engine spends exactly it; one the last collect finished does not), wait in town, or train at the yard at
//              the server's fee, once (too little gold, under the yard's Level, a hero who moved on: it waits and the hunt
//              says why). A hunt the player leaves runs nothing. A forged choice or skill stores nothing; no price or
//              count is ever taken; no client role reaches the start.
//   ITINERARY-PARTY  two seats, two choices: each hunt froze its own hero's and each end ran its own.
//   ITINERARY-IDEM  a second apply of the two 2027-04-25 itinerary files is byte-identical.
//   DEATHXP    the death states its price; one death_xp row; bank = start +
//              gains − price; an over-charge is refused.
//   TALLY      tally = Σ ledger rows stamped with the session.
//   ANALYZER   dealt / taken / healed persisted per session from the engine's
//              tally; a free character reads no analyzer, a premium one does.
//   REPORT     the hunt report's counters (FB-7, GR-66; 1053-hunt-report.sql): a dying
//              hero and an eating one each write the SAME report with the browser
//              closed and the hunt viewed; the death is a lowest health of 0 by its
//              monster at its instant and a close call; each meal is a use of its
//              food rule; the bar and gear are there; the hunt section and the free
//              analyzer carry it.
//   ANALYZER-COVER  the analyzer's coins are every coin the hunt put in the purse
//              (2027-05-15-analyzer-cover-coins.sql): after a sell-to-cover, coins
//              less waste is the purse's move and the loot value is the loot still
//              held; the tick (browser closed) and the player's settle (viewed) alike.
//   BETA       the beta premium switch (2026-12-17-beta-premium.sql, Tyler 10-23):
//              on, a FREE hero is premium in every surface (the edge's cap, the
//              rest, the section + the client's isPremium, the analyzer, the login
//              claim, outfits) with no premium_until written; off, the same hero is
//              free; a real premium_until works alone; no other body reads the
//              column or the switch past hr_premium_until / hr_premium_active.
//   PARTY      two characters in one party hunt ONE instance: one world, both
//              paid, kills journalled each, gold split; a settle missing a
//              member is refused member_set.
//   MEMBER-STATE  (2027-02-02-settle-cost.sql) the read hands each member its
//              engine inputs (hr_hunt_member_state): the engine input built from
//              it is the one built from hr_state_of, and three windows proposed
//              from it and from a twin read of whole envelopes are byte-identical.
//   TALENTS-LIT  (1946-talent-roads.sql, 1141-talents-armed.sql) the data's Talent switch and the chain's agree, and the settle reads the build: a
//              hero whose Level 25 was written while the switch was off (nothing learned, auto-spend on) reads its points placed in its envelope and
//              plays its first window exactly as the same hero with that build written; auto-spend off, another Road and the switch off differ.
//   TALENTS-IN-HUNT  (1366-talents-in-hunt.sql, 1810) a point learned in a hunt counts from the seed horizon: the fight already shown stays, then the
//              build plays, the hunt viewed and the browser closed alike; a Reset, a switched pick and another build answer hunt_open there.
//   BOTH-PATH-TALENTS  (Security 2026-12-04 C-2's lighting note) a hero 300 XP short of its next Level with auto-spend on: the tick's 90 s windows
//              (browser closed) and a player's irregular instants (viewed) write the same rows and the same build, the one src/core/roads.js
//              places. All on the Danger scale (the real Meadowbrook Thicket), where every step of an amount plays.
//   TICK-ONE-READ  the browser closed: one fire over a party's selectors reads and
//              commits the instance ONCE, the rest `instance_settled`, no
//              envelope built; a backlog past the span cap is one slice a
//              fire, never one per member, the rest the next fire's.
//   LEAVE-FLOOR  a mate's pending leave holds back no start point (QA pass 11): viewed, an ask inside the floor is answered one until
//              the leave's instant comes, then it settles at once and the leaver goes; the browser closed, the same rows.
//   END-FLOOR  a hunt's end on screen is looked for inside the floor (QA pass 12): viewed, an ask that says so (`end`) lands the end there
//              and nothing else; with no end there, or not asked so, it writes nothing; the browser closed, the same rows.
//   BOSS-SAVE  a boss's kill is saved by the first viewed ask after it (Tyler 2026-12-23), a confirm past the floor or an `end` ask inside it;
//              neither writes before it, a lesser kill saves nothing, a second page's ask writes nothing more; the browser closed, the same rows.
//   VIEWED-ENVELOPE  the hunt viewed: a landed settle reads no envelope beside
//              the commit's projection (which names every member's frozen-row key
//              at its window's start: hunt_check.peers); an early answer reads the
//              caller's once and carries it; the tick's early answer carries none.
//   PARTY-RESTART  a restarted instance (no world, a kept swing counter) settles on from it.
//   PARTY-LEAVE  ONE RULE A PARTY (1093-party-rule.sql) through the chain, BOTH PATHS (tick windows =
//              browser closed, a player's instants = viewed, the same rows): the leader's line is every
//              seat's (a member's own moves nothing), unsaid the rest hunt on; a forged cascade end
//              refused; the leaver `left`, the rest hunt on and are told (members[].ended), under either line
//              (LEAVES_ALONE); under All come home a seat out of stamina sends the rest `party_member_left`, settled through
//              it, named by end_by; the party stays and starts again with the line as set.
//   PARTY-LEAVE-DIED  a death through the chain, both paths: unsaid the rest hunt on and are told it
//              died; under All come home they end `party_member_died` at the same boundary, settled through it.
//   PARTY-LEAVE-KICK  a kick sends nobody home (Coordinator ruling 2026-10-23), both paths, under the leader's
//              All come home: the read flags only the removed seat; its own end (stamina, before its leave) sends nobody home.
//   PARTY-LEAVE-IDEM  a second apply of 2026-12-18-party-leave-together.sql is byte-identical (bodies,
//              grants, the column, the baseline row): §0 accepts its own post-images.
//   HOLD-SEAT  "One tank holds" (Tyler 2026-10-22): the read's instance.hold_seat reaches the LEADING
//              member's hero only, and the proposed world holds that seat's unit (at once in a world made
//              in the window); a seat that is no member's names no unit (take turns).
//   PARTY-KICK a member closed by the database between settles (a kick, a leave at
//              once) walks its unit out; the next settle still commits (live P1 10-20:
//              `tally ... not a hero` on every fire).
//   PARTY-GRIEF one member's own state never ends its party's hunt (threat model #7):
//              a member racing its own bag (Storage deposit between the read and the
//              commit of the bones its cover sells) is refused cover_over six fires in
//              a row; the count is ITS seat's, the sixth ends ITS hunt alone; the
//              partner hunts on and is paid next settle; both doors, the same rows.
//   PARTY-WORLD #73: a refusal the shared world causes (the ground's gold bound 0: value_over
//              in seat 0's half) is counted on the INSTANCE, never a seat; the sixth ends
//              BOTH hunts at one boundary, `server`, one window_forfeit each; both doors.
//   PARTY-VIEW the real `party` section of a settled two-hero hunt, read by the
//              client's own reader (src/session/hunt-sections.js partyOf), yields
//              both members the party panel draws: unit (= the session's world
//              unit), name, role, HP / mana off the pose, dealt, DPS; leader and
//              self are units; `account.max_concurrent` is the server config.
//   PARTY-STAMINA-POOL (2027-04-26-party-stamina-truth.sql, the audit's F7) a seat's low
//              stamina in the `party` section is its POOL, never the stored column: a seat
//              rested since its last hunt warns of nothing at the Start; once low, the
//              leader is shown the number the seat's own `stamina` section shows; the tick
//              (browser closed) and a viewer's settles leave the same.
//   TOWN-DEFAULTS the bar's unset options read the engine's pick (2027-01-25-town-defaults.sql):
//              alone in town, a party in town, a hunt before its first settle == roles.js
//              defaultSettings for the role and party, GOLD_FLOOR.default; the first settle's
//              unit carries exactly that pick; a saved option wins.
//   FIRST-MANA before a hunt's first settle the hero and every hunting member read their full
//              mana (hunt-spawn.js), never null; the client's readers get a number.
//   VALUE-CEILING  the Danger Level XP ceiling is read before the credit it bounds (Security 2026-12-04 C-3, p04): two forged
//              windows on the real Meadowbrook Thicket are refused against ONE ceiling; mutant: the bounds read after hr_apply.
//   LEAVE-TOGETHER-HORIZON  All come home (the verb and the company line) pressed 2 s before the leader's foreseen death sends
//              nobody home with it (Security C-2, E-2): the pick at once, played from the seed horizon; two cuts; mutants: no hold, the pick played.
//   VALUE      every bound refuses a forgery and moves nothing: gold / XP /
//              item (value_over), kills (kills_over), the world's size, shape and
//              swing, the store without consent (store_off), the lane caps
//              (too_many_uses), an unsold id (not_for_sale).
//   FORFEIT    the sixth refused commit in a row forfeits the window: ended `left`
//              (Leave pressed) or `server` (browser closed) at the last accepted
//              boundary, purse unmoved, one window_forfeit row, bag home; a landed
//              commit starts the count over. A member's own-state refusal counts on
//              its seat; a world code (#73: kills_over, value_over, ...) and an
//              instance refusal on the instance; each count starts over.
//   FORFEIT-PLAN  a forfeit ends the seat `server`, an automatic end, so the hunt's frozen
//              plan runs (back to the gathering job it had at Enter), once, both doors
//              (2027-05-29-forfeit-plan.sql; Andy's Tower four stayed idle, 2026-11-19).
//   DEPLOY     a deploy never ends a hunt: a catalogue world-shape move with the edge
//              landing before or after it (v0.2.32 live). Catalogue first: the old
//              engine's settles are held (never counted); edge first: the new engine
//              proposes nothing; then the whole owed window lands, both doors, party.
//   REPLAY     the same keys re-committed answer replayed and move nothing; a
//              stale proposal answers session_moved.
//   SETTINGS   the hero's stored options reach its unit in the persisted world.
//   TICK-0     cron to edge: hr_tick_cron_run leases the due session and queues
//              its own `hunts` body; runTick settles from it.
//   SLOT       a slot-1 hunt's settle binds every read and write to slot 1.
//   XPDOOR     the client's combat-XP door pays nothing.
//   BESTIARY   no ladder prices a fight.
//
// RETIRED with the C2 single-foe path (lane S1), each with its reason; the
// arm named in [brackets] holds the property where one survives:
//   PRESS / ACTIONBAR / ACTIONBAR-RULE  hunts are idle (Tyler 2026-10-16): no
//     press, no conditional supply slot, no spell-slot kind; the bar is ability
//     ids [ONE-PATH, and hunt-settings-options.sql §6 executes the bar check].
//   VIGOUR  Vigour's exports left with src/core/hunt.js [ONE-PATH; TICK-2's
//     deleted-outright names].
//   HEAL  "a heal fires on a body" / "heals one less": food is consumables.js
//     on the world unit [SUPPLY-RULE pins the amount; hunt-core/consumables the
//     living-only rule].
//   FRESH  the fresh-hero balance forecast ran on Mill Cellar's single-foe pull;
//     no ground ships until the sewer content lane (week plan item 17), which
//     re-homes the forecast on a real ground.
//   SEAMS S3 (reserved lane cooldown keys): sessions hold no cooldowns any more;
//     every lane lives on the hero's unit [hunt-core/abilities clocks-survive-a-cut].
//   SEAMS S1 (the pull cycle on the instance row): the cycle is the world's
//     [TICK-1 compares the instance world byte for byte].
//   TICK-1 "the buff queue at the read clock": re-homed on BUFF (the queue is
//     re-measured at every boundary, so a cut cannot move a buff's end).
// ════════════════════════════════════════════════════════════════════════
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHmac } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { SHIM_CRYPTO, SHIM_VAULT, SHIM_NET } from './world-tick-token-shims.mjs';
import { NO_FREE_SHOT } from './_no-free-shot.mjs';
import { isMain } from './_is-main.mjs';
import { setGold } from './_gold.mjs';
import { loadApplyOrder } from '../tools/lib/apply-order.mjs';
import { sourceQuery } from '../tools/lib/version-stamp.mjs';
/* The fuel runs left with the old Inner Flame skill (lane/cloud-retire-flame-skill); the artisan pointer the RESUME, ITINERARY, END and
   FORFEIT-PLAN arms go back to is inert machinery until its own retirement: the fixture rows are planted in the main replay and the
   edge's index (tests/_fuel-runs.mjs). */
import { plantFuelRuns, plantEdgeDir } from './_fuel-runs.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const MUTATE = process.argv.includes('--mutate');
let AS_OF_PLANT = null;
const CLOSED = process.argv.includes('--closed');
const FN = join('supabase', 'functions', 'hr-accrue');
const UIDS = ['00000000-0000-4000-8000-0000000c5d01', '00000000-0000-4000-8000-0000000c5d02',
  '00000000-0000-4000-8000-0000000c5d03', '00000000-0000-4000-8000-0000000c5d04'];
const UID = UIDS[0];

async function loadEdge(root) {
  const u = (p) => pathToFileURL(join(root, p)).href;
  await plantEdgeDir(join(root, FN));
  /* the engine's own instance of a src/data module: src/core imports src/data with the build's ?v= (CLAUDE.md §5) */
  const V = sourceQuery(root);
  return {
    /* the engine's own spells (noCasts turns its switch off for an arm whose subject is not the spells) */
    SPELLS: await import(u('src/data/monster-spells.js') + V),
    HS: await import(u(join(FN, 'hunt-settle.js'))),
    LK: await import(u(join(FN, 'hunt-look.js'))),
    REQ: await import(u(join(FN, 'request.js'))),
    AC: await import(u(join(FN, 'accrual.js'))),
    SEED: await import(u(join(FN, 'hunt-seed.js'))),
    TR: await import(u(join(FN, 'tick-reads.js'))),
    HT: await import(u('src/core/hunt-track.js')),
    IN: await import(u(join(FN, 'intents.js'))),
    TK: await import(u(join(FN, 'tick.js'))),
    SA: await import(u(join(FN, 'set-activity.js'))),
    HSD: await import(u('src/data/hunt-sessions.js')),
    /* the Blessings' one cut row (DEATHXP-BLESS) */
    BL: await import(u('src/data/blessings.js')),
    /* The client's envelope applier is read from the REAL tree (the mutant copies
       hold only the edge, src/core and src/data). */
    ENV: await import(pathToFileURL(join(ROOT, 'src', 'session', 'envelope.js')).href),
    CD: await import(u('src/data/consumables.js')),
    SB: await import(u('src/data/supply-basics.js')),
    RUNES: await import(u('src/data/runes.js')),
    TUN: await import(u('src/data/hunt-tuning.js')),
    AR: await import(u('src/core/action-rules.js')),
    CS: await import(u('src/core/combat-sim.js')),
    SPAWN: await import(u('src/core/hunt-spawn.js')),
    PS: await import(u('src/core/party-split.js')),
    HR: await import(u('src/core/hunt-rewards.js')),
    ROLES: await import(u('src/data/hunt-roles.js')),
    /* the role defaults' own rows (PARTY-ROSTER: a lone hero's target mode) */
    RS: await import(u('src/data/rule-subjects.js') + V),
    XS: await import(u('src/core/hunt/xp-share.js')),
    WS: await import(u('src/core/hunt/world-state.js')),
    GRID: await import(u('src/core/hunt/grid.js')),
    VIT: await import(u('src/core/vitals.js')),
    XP: await import(u('src/core/xp.js')),
    C: await import(u('src/core/combat.js')),
    MONSTERS: (await import(u('src/data/monsters.js'))).MONSTERS,
    ITEMS: (await import(u('src/data/items.js'))).ITEMS,
    /* the member the settle builds each hero with (its priced snapshot: RUNE-SPEND's loaded-rune check) */
    MB: await import(u('src/core/member.js')),
    root,
  };
}

/* The engine of `root` with a bow's free arrows taken away: a hero who can't fight (_no-free-shot.mjs). Answers { M, done }. */
async function bareOf(root) {
  const dir = mkdtempSync(join(tmpdir(), 'hr-s1-bare-')), [file, from, to] = NO_FREE_SHOT;
  for (const d of ['src/core', 'src/data', FN]) cpSync(join(root, d), join(dir, d), { recursive: true });
  cpSync(join(root, 'src/build-info.js'), join(dir, 'src/build-info.js'));
  const src = readFileSync(join(dir, file), 'utf8');
  if (src.split(from).length !== 2) throw new Error('HARNESS: the free shot is not written as ' + JSON.stringify(from));
  writeFileSync(join(dir, file), src.replace(from, to));
  return { M: await loadEdge(dir), done: () => rmSync(dir, { recursive: true, force: true }) };
}

const canon = (v) => {
  if (Array.isArray(v)) return '[' + v.map(canon).join(',') + ']';
  if (v && typeof v === 'object') return '{' + Object.keys(v).sort().map((k) => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}';
  return JSON.stringify(v);
};
const firstDiff = (a, b) => {
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  return `at char ${i}: …${a.slice(Math.max(0, i - 100), i + 100)}… vs …${b.slice(Math.max(0, i - 100), i + 100)}…`;
};
const stripComments = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"])\/\/[^\n]*/g, '$1');

/* ── THE FIXTURE GROUND: hunt-core's h1 ground (two rooms and a corridor, three
   pockets, 90 s respawn), played as mill_cellar's. ── */
const GROUND_MAP = Object.freeze([
  '####################', '#........#.........#', '#........#.........#', '#..................#',
  '#..................#', '#........#.........#', '#........#.........#', '####.#########.#####',
  '#..................#', '####################']);
const groundRow = () => ({
  id: 'h1_fixture', hunt: 'mill_cellar', map: 'h1_fixture', start: [[2, 8], [3, 8], [4, 8], [5, 8]],
  pockets: [
    { room: [10, 1, 18, 6], spawns: [{ monster: 'rat', x: 14, y: 3 }, { monster: 'rat', x: 15, y: 4 }] },
    { room: [1, 1, 8, 6], spawns: [{ monster: 'wolf', x: 4, y: 3 }] },
    { room: [1, 8, 18, 8], spawns: [{ monster: 'rat', x: 9, y: 8 }] },
  ],
  route: [0, 1, 2], respawnMs: 90000, pullDist: 1.5, groupFit: 'both',
});
const gridOf = (M) => M.GRID.makeGrid(GROUND_MAP[0].length, GROUND_MAP.length,
  (x, y) => GROUND_MAP[y][x] === '.', (x, y) => GROUND_MAP[y][x] === '#');
/* The fixture ground with every spawn one monster: the cellar's rats never threaten a hero in its
   band (CORE_NUMBERS Q9), so the arms that need a fight with a cost name a harder monster. */
const rowWith = (monster, over) => () => {
  const g = groundRow();
  return { ...g, ...(over || {}), pockets: g.pockets.map((p) => ({ ...p, spawns: p.spawns.map((s) => ({ ...s, monster })) })) };
};
const groundWith = (M, monster, over) => ({ ground: rowWith(monster, over)(), grid: gridOf(M) });
/* Ghouls: a low hero dies there (the DEATH arms). */
const deadlyRow = rowWith('ghoul');
/* A DOOMED HERO'S LONG HUNT (NO-DODGE-LEVERS, FLUSH-HORIZON, END-FLOOR: a death two minutes and more in): gnolls everywhere (wolves until each hero had
   an Armor Expertise of its own, 3195: it lived through the 20 minutes; on gnolls it dies 584 s in), the hero set
   down in the west room's far corner. From the corridor's west end its way in went round through the west room once the leader planned
   round the monsters standing (lane/combat-fixes-1207, pull-cycle.js travel), and the death came 48.5 s in; from the corridor beside its
   wolf, 25.6 s. */
const longDoomRow = rowWith('gnoll', { start: [[2, 3]] });
/* The fixture's rats and wolf in pockets 0-1 (pickups), ghouls in pocket 2 (the death): one window holds
   both (tests/settle-hooks.mjs H-ALL). The party is set down in the east room, by pocket 0: from the corridor its walk to pocket 0
   passes pocket 2's ghoul, which it pulls first since lane/engine-movement (pull-cycle.js packOnTheWay), so the death came before
   any pickup. */
const mixedRow = () => {
  const g = groundRow();
  return { ...g, start: [[11, 6], [10, 6], [11, 5], [10, 5]],
    pockets: g.pockets.map((p, i) => (i === 2 ? { ...p, spawns: p.spawns.map((s) => ({ ...s, monster: 'ghoul' })) } : p)) };
};
/* The DB arms' settles play the ground installGround last put in the catalogue. */
let fixtureRow = groundRow;
/* null = the REAL ground (hunt-ground.js huntGroundOf) and the chain's own catalogue row (a realGround hunter). */
const groundsOf = (M) => (fixtureRow ? { [fixtureRow().hunt]: { ground: fixtureRow(), grid: gridOf(M) } } : {});
const deadlyOf = (M) => ({ ground: deadlyRow(), grid: gridOf(M) });

// ═══════════════════════════════════════════════════════════════════════
// ENGINE ARMS (no database)
// ═══════════════════════════════════════════════════════════════════════
const T0 = Date.UTC(2026, 9, 17, 12, 0, 0);
const IID = '00000000-0000-4000-8000-0000000c5e01';
const SECRET = '-4611686018427387904';
const tier1 = (M) => {
  const basics = {};
  for (const b of M.SB.BASIC_SUPPLIES) basics[b.id] = { kind: b.kind, price: b.price, heals: b.heals || 0, mana: b.mana || 0, partner: b.partner };
  /* `shop`: the rows an empty-handed tier-1 hero's need lands on (the cheapest that covers it) — expectations only;
     the session carries no hunt-tier store (Tyler 2026-10-19: the bar's slots pick the store item). */
  return { basics, shop: { heal: 'salted_shrimp', mana: 'thin_turnip_juice' } };
};

/* One member of an engine-arm instance, in the shape hunt-settle.js memberInput builds. */
function memberIn(M, key, o) {
  const x = o || {};
  const t = tier1(M);
  /* A hero at Level `level` (default 20) with every combat skill at that level (the designer's fit). */
  const L = x.level || 20;
  const skills = x.skills || Object.fromEntries(['melee', 'ranged', 'magic', 'defense'].map((k) => [k, M.XP.skillXpForLevel(k, L)]));
  const role = x.role || 'melee_dps';
  return {
    key, user: key, slot: 0, seat: x.seat || 0, unitId: x.unitId ?? null, sessionId: 's-' + key, version: 1, huntId: 'mill_cellar',
    huntSession: { id: 's-' + key, instanceId: IID, huntFromMs: T0, nextSwingAtMs: T0, swingIndex: 0,
      bag: x.bag || {}, staminaMs: x.stamina ?? 12 * 3600000, staminaMaxMs: x.staminaMax ?? 12 * 3600000,
      basics: t.basics, goldFloor: x.floor ?? 0, supplySource: x.source || 'mine', onEmpty: x.empty || 'switch',
      cover: x.cover || {} },
    skills, levelXp: x.levelXp ?? M.XP.charXpForLevel(L), xpFrac: null, hp: x.hp ?? 1e9, gold: x.gold ?? 0, equipment: x.equipment || {},
    inventory: {}, deathsTodayBefore: 0, deathsLifetimeBefore: 0, hearthfindReady: false, perks: null,
    /* The ROLE key (hunt-roles.js roleWeaponOf): a wand is the Mage, a staff the Healer (Tyler 2026-10-19). */
    hero: M.SPAWN.heroSetup({ weaponType: x.weaponType || ({ melee_dps: 'hammer', ranger: 'ranged', mage: 'wand', healer: 'staff' }[role] || 'sword'),
      options: x.options || {}, bar: x.bar || [], partyRoles: x.partyRoles || [role], leaveTogether: x.together === true, fallTogether: x.fall === true }),
    ...(x.extra || {}),
  };
}
function instIn(M, members, spanMs, extra) {
  return Object.assign({ instance: { id: IID, nextSwingAtMs: T0, world: null }, window: { fromMs: T0, toMs: T0 + spanMs },
    secret: SECRET, ...groundsOf(M).mill_cellar, items: M.ITEMS, monsters: M.MONSTERS, members }, extra || {});
}
/* Run `fn` with no monster casting (the engine's own switch, data/monster-spells.js SPELL_SWITCH, put back after): for an arm whose
   subject is not the spells and whose fixture hero cannot afford them. */
function noCasts(M, fn) {
  const sw = M.SPELLS.SPELL_SWITCH, was = sw.live;
  sw.live = false;
  try { return fn(); } finally { sw.live = was; }
}
/* Run an instance over [T0, T0 + span) cut at `cuts`, carrying the world and every session like the database does. */
function runCut(M, mk, spanMs, cuts, over) {
  const members = mk();
  const edges = [T0, ...cuts.filter((c) => c > T0 && c < T0 + spanMs).sort((a, b) => a - b), T0 + spanMs];
  let world = null; let next = T0;
  const outs = [];
  for (let i = 1; i < edges.length; i++) {
    /* an ended member's session is closed: the next window reads only the open ones, as the database does */
    const open = members.filter((x) => !x.ended);
    if (!open.length) break;
    const out = M.AC.accrueHunt(instIn(M, open, 0, { ...(over || {}), instance: { id: IID, nextSwingAtMs: next, world },
      window: { fromMs: edges[i - 1], toMs: edges[i] } }));
    if (!out.accrued) continue;
    outs.push(out);
    world = out.world; next = out.settledTo;
    for (const p of out.members) {
      const m = members.find((x) => x.key === p.key);
      const h = p.hunt;
      m.huntSession = Object.assign({}, m.huntSession, { swingIndex: h.swing_to, nextSwingAtMs: Date.parse(h.next_swing_at),
        staminaMs: h.stamina,
        bag: Object.fromEntries(Object.entries(m.huntSession.bag).map(([id, l]) => [id, { ...l, left: (l.left ?? l.loaded) - (h.uses[id] || 0) }])) });
      m.unitId = h.unit_id;
      m.hp = p.delta.hp;
      for (const [k, v] of Object.entries(p.delta.xp || {})) m.skills = { ...m.skills, [k]: (m.skills[k] || 0) + v };
      m.levelXp += p.delta.level_xp || 0;
      m.gold += p.delta.gold || 0;
      if (h.ended) m.ended = h.ended;
    }
  }
  return { outs, members, world };
}

/* THE RARE ROLL (Tyler L8), on scripted dice: party-split.js rareRoll, then the one reward path
   (hunt-rewards.js rewardSwing) for a kill that drops two commons and one rare. */
function rareRollRules(M) {
  const problems = [];
  const { rareRoll } = M.PS;
  const dice = (list) => {
    const q = list.slice();
    return { int: (a, b) => { if (a === b) return a; if (!q.length) throw new Error('an unscripted draw ' + a + '..' + b); return q.shift(); },
      chance: () => true, next: () => 0.99, left: () => q.length };
  };
  const say = (r) => canon({ winner: r.winner, rolls: r.rolls, reroll: r.reroll, won: r.won });
  let r = rareRoll([1, 2, 3], null, dice([40, 90, 12]));
  if (say(r) !== canon({ winner: 2, rolls: { 1: 40, 2: 90, 3: 12 }, reroll: null, won: [2] })) problems.push('the highest roll does not win: ' + say(r));
  let d = dice([90, 90, 12, 30, 70]);
  r = rareRoll([1, 2, 3], null, d);
  if (say(r) !== canon({ winner: 2, rolls: { 1: 90, 2: 90, 3: 12 }, reroll: { 1: 30, 2: 70 }, won: [2] }) || d.left()) problems.push('a tie is not re-rolled among the tied: ' + say(r));
  r = rareRoll([1, 2, 3], [2], dice([50, 60]));
  if (say(r) !== canon({ winner: 3, rolls: { 1: 50, 3: 60 }, reroll: null, won: [2, 3] })) problems.push('a winner rolls again before everyone has won: ' + say(r));
  d = dice([]);
  r = rareRoll([1, 2, 3], [2, 3], d);
  if (say(r) !== canon({ winner: 1, rolls: {}, reroll: null, won: [2, 3, 1] })) problems.push('the last hero without a win does not take it: ' + say(r));
  r = rareRoll([1, 2, 3], [2, 3, 1], dice([10, 20, 30]));
  if (say(r) !== canon({ winner: 3, rolls: { 1: 10, 2: 20, 3: 30 }, reroll: null, won: [3] })) problems.push('the rotation does not start over once everyone has won: ' + say(r));
  r = rareRoll([1, 2, 4], [2, 3], dice([5, 9]));
  if (say(r) !== canon({ winner: 4, rolls: { 1: 5, 4: 9 }, reroll: null, won: [2, 4] })) problems.push('a leaver is kept or a joiner is not eligible: ' + say(r));

  /* The reward path: commons a, b round-robin from the offset (1: unit 2 then unit 1), the rare r to the roll. */
  const monsters = { x: { gp: [0, 0], drops: [{ id: 'a', ch: 1 }, { id: 'b', ch: 1 }, { id: 'r', ch: 0.01 }] } };
  const kill = (heroes, script, rareWon) => {
    const got = []; const events = [];
    /* every hero alive, as hunt-spawn.js makes them: a kill pays only heroes alive at it (hunt-rewards.js livingAt, b5bb6cf6d) */
    const world = { units: [...heroes.map((id) => ({ id, side: 'hero', alive: true })), { id: 9, side: 'mon', kind: 'x' }], rareWon: rareWon ?? null };
    const members = new Map(heroes.map((id) => [id, { unitId: id, state: {}, hs: { tally: { kills: 0 } }, bonus: () => 0, weakness: () => ({ dropMult: 1 }),
      fx: { addItem: (item) => got.push(item + '>' + id) } }]));
    const rng = dice(script);
    M.HR.rewardSwing(members, [{ type: 'kill', u: heroes[0], t: 9, atMs: 5000 }], world,
      { rng, monsters, hearthfind: false, emit: (e) => { if (e.type === 'rare_roll') events.push(e); } });
    return { got: got.join(' '), events, world, left: rng.left() };
  };
  const two = kill([1, 2], [1, 70, 30]);
  if (two.got !== 'a>2 b>1 r>1') problems.push(`a party kill paid ${two.got}, want the commons round-robin (a>2 b>1) and the rare to the 70 (r>1)`);
  const ev = two.events[0];
  if (two.events.length !== 1 || !ev || ev.type !== 'rare_roll' || ev.u !== 1 || ev.item !== 'r' || canon(ev.rolls) !== canon({ 1: 70, 2: 30 }) || ev.atMs !== 5000) {
    problems.push('the rare roll event is ' + canon(two.events));
  }
  if (canon(two.world.rareWon) !== '[1]' || two.left) problems.push(`the world's rotation is ${canon(two.world.rareWon)} (want [1]), ${two.left} draws unspent`);
  const next = kill([1, 2], [1], [1]);
  if (next.got !== 'a>2 b>1 r>2' || canon(next.events[0] && next.events[0].rolls) !== '{}') problems.push(`the next rare went ${next.got} (the winner must wait: r>2, no dice)`);
  const solo = kill([1], []);
  if (solo.got !== 'a>1 b>1 r>1' || solo.events.length || solo.world.rareWon !== null) problems.push(`a solo kill paid ${solo.got} with ${solo.events.length} roll events (the hero takes all, no die, no rotation)`);
  return problems;
}

const ENGINE_ARMS = {
  'VERB-SAVE': async (M) => {
    const problems = [];
    const u = (f) => import(pathToFileURL(join(M.root, FN, f)).href);
    const { runShopBuy } = await u('shop-buy.js'), { GOLD_OFFERS } = await u('catalogue.js'), { settleBeforeMutate } = await u('settle-first.js');
    const offer = Object.keys(GOLD_OFFERS)[0], sid = '33333333-3333-4333-8333-333333333333';
    /* the database as the statements see it; `saved`: the world tick saves the hunt as the verb asks for the open session (version 11, 90 gold less) */
    const world = (saved) => {
      const w = { version: 10, gold: 1e9, applied: [], settledTo: Date.now() - 1000 };
      const state = () => ({ ok: true, version: w.version, state: { active_kind: 'combat', active_id: 'x', gold: w.gold, accrued_to: new Date().toISOString(), hp: 10 }, inventory: {}, now: new Date().toISOString() });
      w.state = state;
      w.exec = async (sql, a) => {
        if (sql === M.HS.HUNT_OPEN_SQL) { if (saved) { w.version = 11; w.gold = 1e9 - 90; } return [{ session: sid }]; }
        if (sql === M.HS.HUNT_READ_SQL) return [{ allowed: true, now: new Date().toISOString(), perks: {}, inst: { open: true, instance: { id: 'i', hunt: 'h', settled_to_ms: w.settledTo, enabled: true, world_shape: null, session_mode: 'hunt' },
          members: [{ user: UID, slot: 0, session: { id: sid }, state: { ok: true, version: w.version } }] } }];
        if (/hr_apply\(/.test(sql)) { w.applied.push(Number(a[2])); return [{ res: Number(a[2]) === w.version ? { ...state(), version: w.version + 1 } : { ok: false, error: 'version_conflict' } }]; }
        if (/hr_state_of/.test(sql)) return [{ allowed: true, state: state(), cap_ms: 36e6, now: new Date().toISOString() }];
        if (/hr_press_decided/.test(sql)) return [{ said: null }];
        return [{}];
      };
      return w;
    };
    for (const saved of [false, true]) {
      const w = world(saved), what = saved ? 'saved between the reads' : 'CONTROL, nothing between';
      const r = await runShopBuy({ exec: w.exec, user: UID, slot: 0, intentId: '22222222-2222-4222-8222-222222222222', offer, qty: 1, shown: GOLD_OFFERS[offer].gold });
      if (r.status !== 200 || w.applied.join() !== String(saved ? 11 : 10)) problems.push(`a purchase during a hunt (${what}) answered ${r.status} ${r.body && r.body.error}, committed at ${w.applied.join()} with the row at ${w.version}`);
    }
    /* version and character move together: a fresh version over the old character would pass the stale-read check it exists for */
    const w = world(true), before = w.state();
    const s = await settleBeforeMutate({ exec: w.exec, user: UID, slot: 0, verb: 'shop_buy', env: before, nowMs: Date.now(), capMs: 36e6 });
    if (!s.proceed || s.version !== 11 || !s.env.state || s.env.version !== 11 || s.env.state.gold !== 1e9 - 90) problems.push(`the verb goes on at version ${s.version} with the character of version ${s.env && s.env.version}`);
    return problems;
  },
  'TICK-2': async (M) => {
    const problems = [];
    const dir = join(M.root, FN);
    /* DELETED OUTRIGHT (the closed rebuild, lane C2; the C2 bar, lane S1). No edge file may name one in CODE again. */
    const gone = new RegExp(['hr_attended_kills', 'hr_credit_kills', 'ATTENDED_MAX_FIDELITY', 'attendedKillCap',
      'away-receipt', 'withAwayReceipt', 'receiptRescue', 'last_away_receipt', 'hr_vigour_of', 'vigourCharge',
      'VIGOUR_', 'autoEatEnabled', 'resolveAutoEat', 'auto_eat_', 'huntStance', 'hunt_stance', 'evaluateStop',
      'consec_falls', 'recovering_until', 'recoveringUntil', 'KNOCKOUT_MS', 'resumeHpFor', 'fallsLimit', 'down_ms', 'retreatAtFall', 'killBonusesFor', 'charmIndex', 'killsByClass', 'trophyIndex',
      'readTickBestiary', 'companionXpBacked', 'COMPANION_XP_SERVER_BACKED', 'partyIntentFence', 'tick-party',
      'tick-combat', 'claim-reward', 'dungeon-settle', 'quartermaster-buy', 'runEnchant', 'hunt_use', 'barSlot',
      'hr_hunt_apply\\(', 'hr_hunt_engine_read'].join('|'));
    for (const f of readdirSync(dir).filter((n) => /\.(js|ts)$/.test(n))) {
      const code = stripComments(readFileSync(join(dir, f), 'utf8'));
      const m = code.match(gone);
      if (m) problems.push(`${f} still names \`${m[0]}\` in code (deleted outright)`);
    }
    const presence = /\baway\b|presence|last_seen|capMs|cap_ms|hr_accrue_cap_ms|hr_offline_cap_ms|return_anchor|horizon/;
    for (const f of ['hunt-settle.js', 'hunt-seed.js', '../../../src/core/hunt-ground.js', '../../../src/core/hunt-track.js']) {
      const code = stripComments(readFileSync(join(dir, f), 'utf8'));
      const m = code.match(presence);
      if (m) problems.push(`${f} reads \`${m[0]}\` — the hunt settle may not consult presence, a cap or ctx.away (TICK-2)`);
    }
    /* memberSide lives in src/core/member.js since option B (the browser's live view shares it). */
    const acc = stripComments(readFileSync(join(dir, 'accrue-hunt.js'), 'utf8') + '\n' + readFileSync(join(dir, '..', '..', '..', 'src', 'core', 'member.js'), 'utf8'));
    const body = ['accrueHunt', 'memberSide', 'memberDelta'].map((fn) => {
      const i = acc.indexOf('function ' + fn + '(');
      const j = acc.indexOf('\nfunction ', i + 10);
      const k = acc.indexOf('\nexport function ', i + 10);
      const end = [j, k].filter((x) => x > i).sort((a, b) => a - b)[0];
      return i >= 0 ? acc.slice(i, end) : '';
    }).join('\n');
    if (!body.includes('function accrueHunt(')) problems.push('accrue-hunt.js has no accrueHunt — the hunt body moved; re-point TICK-2');
    for (const re of [/\baway\s*:/, /ctx\.away/, /\.away\b/, /capMs/, /presence|last_seen|horizon|return_anchor/]) {
      const m = body.match(re);
      if (m) problems.push(`the hunt body contains \`${m[0]}\` — a hunt reads no ctx.away and no presence (TICK-2)`);
    }
    /* THE BEHAVIOUR: presence- and away-era inputs are inert for an instance. */
    const mk = (extra) => [memberIn(M, 'a', { bag: { cooked_shrimp: { loaded: 20, left: 20 } }, extra })];
    const base = M.AC.accrueHunt(instIn(M, mk(), 900000));
    if (!base.accrued || !base.members.length) problems.push(`CONTROL: the reference window did not settle (${base.reason})`);
    const variants = {
      accruedToMs: T0 + 300000, activeSinceMs: T0 - 86400000, capMs: 1, combatXpAccruedToMs: T0 + 600000,
      lastSeenAt: new Date(T0).toISOString(), caller: 'collect', away: true,
    };
    const shape = (o) => canon({ m: o.members.map((x) => ({ d: x.delta, h: x.hunt })), w: o.world });
    for (const [k, v] of Object.entries(variants)) {
      const onMember = M.AC.accrueHunt(instIn(M, mk({ [k]: v }), 900000));
      const onInst = M.AC.accrueHunt(instIn(M, mk(), 900000, { [k]: v }));
      for (const [where, out] of [['member', onMember], ['instance', onInst]]) {
        if (shape(out) !== shape(base)) problems.push(`the window moved when the ${where} carried \`${k}\` — a hunt read a presence/away-era input ${firstDiff(shape(base), shape(out))}`);
      }
    }
    return problems;
  },

  SEED: async (M) => {
    const problems = [];
    const f = M.SEED.swingSeederFor(SECRET, IID);
    const ref = (secret, iid, i) => createHmac('sha256', 'hearthrise:hunt-swing:v1:' + secret).update(`hunt:${iid}:s:${i}`, 'utf8').digest().readUInt32BE(0);
    for (const i of [0, 1, 2, 77, 123456]) if (f(i) !== ref(SECRET, IID, i)) problems.push(`swing ${i}: the seeder is not HMAC-SHA256(secret, 'hunt:<instance>:s:<i>')`);
    const all = M.SEED.seederFor(SECRET, IID);
    if (all('s', 7) !== f(7)) problems.push('the swing seeder is not the `s` domain of the instance seeder');
    if (new Set(['s', 'g', 'r', 'c:offense', 'c:heal'].map((d) => all(d, 7))).size !== 5) problems.push('five domains at one index share a seed');
    let refused = false; try { all('swing', 1); } catch { refused = true; }
    if (!refused) problems.push("an unknown seed domain ('swing') was hashed instead of refused");
    if (new Set(Array.from({ length: 256 }, (_, i) => f(i))).size < 250) problems.push('256 swings produced too few distinct seeds');
    if (M.SEED.swingSeederFor(SECRET, IID)(9) === M.SEED.swingSeederFor(SECRET, '00000000-0000-4000-8000-0000000c5e02')(9)) problems.push('two instances share a swing seed');
    /* KEY WIDTH: two secrets whose TEXT collides under 32-bit FNV-1a still seed differently. */
    const fnv = (s) => { let h = 0x811c9dc5; for (let k = 0; k < s.length; k++) { h ^= s.charCodeAt(k); h = Math.imul(h, 0x01000193); } return h >>> 0; };
    const seen = new Map(); let pair = null;
    for (let n = 1n; !pair && n < 400000n; n++) {
      const s = String(1000000000000000000n + 7919n * n);
      const h = fnv(s);
      if (seen.has(h)) pair = [seen.get(h), s]; else seen.set(h, s);
    }
    if (!pair) problems.push('CONTROL: no FNV-1a text collision found');
    else {
      const a = M.SEED.swingSeederFor(pair[0], IID); const b = M.SEED.swingSeederFor(pair[1], IID);
      let same = 0; for (let i = 0; i < 16; i++) if (a(i) === b(i)) same++;
      if (same > 1) problems.push(`two secrets colliding as 32-bit text seed ${same}/16 swings alike — the mix is not keyed by the whole secret`);
    }
    for (const bad of ['', 'abc', '1.5', null]) {
      let threw = false; try { M.SEED.swingSeederFor(bad, IID); } catch { threw = true; }
      if (!threw) problems.push(`a malformed secret ${JSON.stringify(bad)} was accepted`);
    }
    /* THE REFUSAL ITSELF, not any throw: since the row door (combat-sim.js huntPlayOf reads ctx.ground first) a call with no
       ground throws a TypeError before the seed is asked for, and an arm that took any throw let 'an unseeded swing runs on a zero seed'
       survive (run 42454194810). Each call carries the fixture ground; only the engine's own seed refusal passes. */
    const refusalOf = (fn) => { try { fn(); return 'ran'; } catch (e) { return String((e && e.message) || e); } };
    const SEED_REFUSAL = /refusing an unseeded swing/;
    const where = groundsOf(M).mill_cellar || {};
    const m = memberIn(M, 'a');
    const fake = { key: 'a', seat: 0, unitId: null, hs: M.AR.newHuntSession(m.huntSession), state: { skills: {}, levelXp: 0, playerHp: 150, playerMaxHp: 150, playerMaxMana: 100, regenPm: 1000, stats: {} },
      hero: m.hero, snapshot: () => ({ acc: 500, maxHit: 2, def: 1 }), family: 'sword', bonus: () => 0, weakness: () => ({ dropMult: 1 }), fx: {} };
    const unseeded = refusalOf(() => M.CS.simulateHuntInstance({ world: null, nextSwingAtMs: T0, members: [fake] }, { toMs: T0 + 10000, tickMs: 2000, ...where }));
    if (!where.ground) problems.push('HARNESS: the SEED arm has no fixture ground to swing on');
    if (!SEED_REFUSAL.test(unseeded)) problems.push('an UNSEEDED instance swing was not refused for its seed (it ' + (unseeded === 'ran' ? 'ran' : 'failed on: ' + unseeded.slice(0, 140)) + ') — the engine must refuse a swing with no ctx.seed');
    return problems;
  },

  'ONE-PATH': async (M) => {
    const problems = [];
    const files = [];
    const walk = (d) => { for (const n of readdirSync(join(M.root, d), { withFileTypes: true })) {
      if (n.isDirectory()) walk(join(d, n.name)); else if (n.name.endsWith('.js')) files.push(join(d, n.name)); } };
    walk('src/core');
    for (const f of readdirSync(join(M.root, FN)).filter((n) => /\.(js|ts)$/.test(n))) files.push(join(FN, f));
    const retired = /\b(runActionBar|pickHeal|spendFromBag|pickSpawn|swingFoe|simulateTick|resolveKill|spendFromQuiver|fireRules|conditionHolds|assertNoStanceMultiplier|vigourBudgetMin|presses)\b|hs\.pull\b/;
    for (const f of files) {
      const m = stripComments(readFileSync(join(M.root, f), 'utf8')).match(retired);
      if (m) problems.push(`${f} still carries \`${m[0]}\` — retired by the one-path table (spec §1.1)`);
    }
    if (existsSync(join(M.root, 'src/core/hunt.js'))) problems.push('src/core/hunt.js (STANCES, Vigour) still exists');
    const rs = await import(pathToFileURL(join(M.root, 'src/data/rule-subjects.js')).href);
    for (const k of ['RULE_SUBJECTS', 'DEFAULT_PRESET', 'COOLDOWN_LANES', 'SLOT_TARGETS', 'PULL_CAP']) {
      if (k in rs) problems.push(`rule-subjects.js still exports the C2 bar's ${k}`);
    }
    const lines = readFileSync(join(M.root, 'src/core/combat-sim.js'), 'utf8').split('\n').length;
    if (lines >= 600) problems.push(`src/core/combat-sim.js is ${lines} lines (spec §1.1: under 600)`);
    /* THE FOOD COOLDOWN, ONE SOURCE (Tyler 2026-10-19): consumables.js laneMs, 2 s, food and drink alike. */
    if (M.CD.CONSUMABLE_RULES.laneMs !== 2000) problems.push(`the food-and-drink cooldown is ${M.CD.CONSUMABLE_RULES.laneMs} ms, Tyler ruled 2 s`);
    return problems;
  },

  MAXHP: async (M) => {
    const problems = [];
    /* A Level-5 hero one XP short of Level 6 levels up on its first kills: max HP leaves at Level 6's (or the
       Level reached), never lower than it entered; nothing worn, so the heavy share is 0. */
    const near = M.XP.charXpForLevel(6) - 1;
    const m = memberIn(M, 'a', { level: 5, levelXp: near });
    const out = M.AC.accrueHunt(instIn(M, [m], 600000));
    const r = out.members && out.members[0];
    if (!r) return [`CONTROL: the window settled nothing (${out.reason})`];
    if (!(r.delta.level_xp > 0)) problems.push('CONTROL: no Level XP was earned');
    const reached = M.XP.charLevelFromXp(near + (r.delta.level_xp || 0));
    if (!(reached >= 6)) problems.push('CONTROL: the Level-up never happened');
    else if (r.maxHp !== M.VIT.maxHpFor(reached, 0)) problems.push(`a Level-up to ${reached} left max HP at ${r.maxHp}, vitals.js says ${M.VIT.maxHpFor(reached, 0)}`);
    if (!(r.maxHp >= M.VIT.maxHpFor(5, 0))) problems.push(`max HP fell to ${r.maxHp} — raise-only`);
    if (r.levelUps.filter((u) => u.skill === 'level').length !== reached - 5) problems.push(`the Level-ups ${JSON.stringify(r.levelUps)} are not the ${reached - 5} crossed`);
    return problems;
  },

  /* BUFF: a hunt READS the timed buff queue (it fires none): a live +200% damage
     buff kills faster; one that ended before the window pays nothing; one that
     ends mid-window pays exactly while it runs, however the window is cut. */
  BUFF: async (M) => {
    const problems = [];
    const iso = (ms) => new Date(ms).toISOString();
    /* A Level-50 hero on a Rat King ground: every kill takes many swings, so damage (not the respawn
       clock) sets the pace; the cellar's rats die to one swing either way. */
    const KING = groundWith(M, 'rat_king');
    const mk = (buffs) => () => [memberIn(M, 'a', { level: 50, empty: 'end', extra: { buffs } })];
    const kills = (o) => o.outs.reduce((a, x) => a + x.members[0].delta.journal.meta.kills, 0);
    const bare = runCut(M, mk(null), 900000, [], KING);
    const live = runCut(M, mk([{ type: 'damage', magnitude: 200, until: iso(T0 + 3600000), from: iso(T0 - 1000) }]), 900000, [], KING);
    const dead = runCut(M, mk([{ type: 'damage', magnitude: 200, until: iso(T0 - 1000), from: iso(T0 - 600000) }]), 900000, [], KING);
    const dealt = (o) => o.outs.reduce((x, w) => x + Number(((w.members[0].analyzer || {}).dealt || {}).total || 0), 0);
    if (!(dealt(live) > dealt(bare) * 1.5)) problems.push(`a live +200% damage buff dealt ${dealt(live)} against ${dealt(bare)} without — a hunt does not read the buff queue`);
    if (canon(dead.outs.map((o) => o.members[0].delta)) !== canon(bare.outs.map((o) => o.members[0].delta))) problems.push('a buff that ended before the window changed it');
    const mid = [{ type: 'damage', magnitude: 200, until: iso(T0 + 300000), from: iso(T0 - 1000) }];
    /* The same hero outlives the buff, so a queue frozen at a window's start shows. */
    const one = runCut(M, mk(mid), 900000, [], KING);
    const cut = runCut(M, mk(mid), 900000, [T0 + 100000, T0 + 290000, T0 + 310000, T0 + 600000], KING);
    const sum = (o) => canon({ k: kills(o), g: o.outs.reduce((a, x) => a + (x.members[0].delta.gold || 0), 0), w: o.world });
    if (sum(one) !== sum(cut)) problems.push(`a buff ending mid-window paid differently cut and uncut ${firstDiff(sum(one), sum(cut))}`);
    return problems;
  },

  /* WEAKNESS: a basic swing is priced AGAINST its monster, each part measured against the same hunt (same seeds) without it. (1) THE WEAPON'S
     TYPE: a hammer on an ooze (weak to hammer) lands a harder best blow than on an ooze weak to nothing (damage.js typePm: paid on every hit
     since 2026-12-23, so a swing with no rolls still pays it). THE ROLLS THE SETTLE HANDS THE SWING (member.js rollsVs = combat.js
     playerCombatRolls) carry the rest: (2) a hammer with a bane on the ooze's class lands a harder best blow, (3) an ooze that dodges better is
     missed more often. A level-60 hero, so no level-up moves its max hit inside the window; an empty bar, so every blow is a basic swing. */
  WEAKNESS: async (M) => {
    const problems = [];
    const ground = { id: 'ooze_room', hunt: 'mill_cellar', map: 'ooze_room', start: [[2, 8]],
      pockets: [{ room: [10, 1, 18, 6], spawns: [{ monster: 'ooze', x: 14, y: 3 }, { monster: 'ooze', x: 15, y: 4 }] }],
      route: [0], respawnMs: 2000, pullDist: 1.5 };
    const OOZE = M.MONSTERS.ooze, MAUL = M.ITEMS.stone_maul;
    if (OOZE.weaponWeak !== 'hammer' || MAUL.bane) return [`CONTROL: an ooze is weak to ${OOZE.weaponWeak}, not hammer, or the plain hammer has a bane`];
    /* the fight reads the catalogue's own row (damage.js rowOf), so the ooze is changed there and put back; 5,000 HP, so no blow is cut to what is left */
    const fight = (ooze, maul) => {
      const was = { ...OOZE };
      Object.assign(OOZE, { hp: 5000 }, ooze);
      try { return hunt(maul); } finally { for (const k of Object.keys(OOZE)) if (!(k in was)) delete OOZE[k]; Object.assign(OOZE, was); }
    };
    const hunt = (maul) => {
      const mem = memberIn(M, 'a', { level: 60, empty: 'end', equipment: { weapon: 'stone_maul' }, weaponType: 'hammer', options: { stance: 'balanced' } });
      mem.hero = { ...mem.hero, bar: [] };
      const o = M.AC.accrueHunt(instIn(M, [mem], 300000, { ground,
        items: { ...M.ITEMS, stone_maul: { ...MAUL, ...maul } } }));
      if (!o.accrued || !o.world) throw new Error(`CONTROL: the hammer hunt settled nothing (${o.reason})`);
      const id = M.WS.decode(JSON.parse(o.world)).units.find((x) => x.side === 'hero').id;
      const blows = o.events.filter((e) => e.type === 'dmg' && e.u === id && e.ability === 'basic');
      const missed = o.events.filter((e) => e.type === 'miss' && e.u === id).length;
      if (!(missed + blows.length > 30)) problems.push(`CONTROL: only ${missed + blows.length} basic swings at the oozes`);
      return { top: blows.reduce((a, e) => Math.max(a, e.amount), 0), missPct: Math.round((100 * missed) / (missed + blows.length)) };
    };
    const plain = fight({ weaponWeak: null }), matched = fight();
    if (!(matched.top > plain.top)) problems.push(`a hammer's best blow on an ooze is ${matched.top}, on one weak to nothing ${plain.top}: the weapon weakness is not paid`);
    const bane = fight({}, { bane: { class: OOZE.cls, mult: 1.4 } });
    if (!(bane.top > matched.top)) problems.push(`a hammer with a bane on the ooze's class lands ${bane.top} at best, without it ${matched.top}: the bane is not paid`);
    const nimble = fight({ evasion: OOZE.evasion * 20 });
    if (!(nimble.missPct > matched.missPct + 5)) problems.push(`an ooze that dodges twenty times better is missed ${nimble.missPct}% of the time, the plain one ${matched.missPct}%: the swing never reads its monster's evasion`);
    return problems;
  },

  /* CRIT: crit is gear and buffs (playerCombatRolls critChance): a hero with a crit buff lands critical hits, a hero with none draws none,
     and neither journals a count of them (nothing reads one, and a settle writes no row nobody reads). */
  CRIT: async (M) => {
    const problems = [];
    const iso = (ms) => new Date(ms).toISOString();
    const mk = (buffs) => { const m = memberIn(M, 'a', { level: 20, empty: 'end', extra: { buffs } }); m.hero = { ...m.hero, bar: [] }; return () => [m]; };
    const crit = runCut(M, mk([{ type: 'damage_crit', magnitude: 50, until: iso(T0 + 3600000), from: iso(T0 - 1000) }]), 600000, []);
    const none = runCut(M, mk(null), 600000, []);
    const statOf = (o) => o.outs.reduce((a, x) => a + ((x.members[0].delta.progress || []).filter((p) => p.kind === 'stat' && p.key === 'crits' && p.period === '')
      .reduce((s, p) => s + p.add, 0)), 0);
    const flagged = (o) => o.outs.reduce((a, x) => a + x.events.filter((e) => e.type === 'dmg' && e.crit === true).length, 0);
    if (!(flagged(crit) > 5)) problems.push(`a +50% crit buff landed ${flagged(crit)} crit blows in ten minutes`);
    if (statOf(crit) !== 0) problems.push(`the window journalled ${statOf(crit)} critical hits: a ledger row nobody reads`);
    if (flagged(none) !== 0) problems.push(`a hero with no crit chance critted ${flagged(none)} times`);
    return problems;
  },

  /* EVENT-IDS (Tyler 10-18 D): every playback event carries a stable id and its
     server instant, the same id however the windows were cut, so a client
     de-duplicates two overlapping responses and keeps an animation running. */
  'EVENT-IDS': async (M) => {
    const problems = [];
    const mk = () => [memberIn(M, 'a', { level: 20, empty: 'end' })];
    const ids = (o) => o.outs.flatMap((x) => M.HT.huntPlayback(x.track, x.events, 0, 0).events);
    const one = ids(runCut(M, mk, 300000, []));
    const cut = ids(runCut(M, mk, 300000, [T0 + 33000, T0 + 90000, T0 + 91000, T0 + 200000]));
    if (!(one.length > 20)) return [`CONTROL: only ${one.length} events`];
    for (const e of one) if (typeof e.id !== 'string' || !Number.isInteger(e.atMs) || !e.id.startsWith(e.atMs + '.')) { problems.push(`an event without a stable id / server instant: ${JSON.stringify(e)}`); break; }
    if (new Set(one.map((e) => e.id)).size !== one.length) problems.push('two events of one window share an id');
    const key = (l) => canon(l.map((e) => [e.id, e.type, e.u ?? null, e.t ?? null]));
    if (key(one) !== key(cut)) problems.push(`event ids moved with the cut ${firstDiff(key(one), key(cut))}`);
    return problems;
  },

  'STAMINA-RULE': async (M) => {
    const problems = [];
    const st = M.AR.staminaStep; const cap = M.HSD.STAMINA_MAX_MS;
    /* the hunting day (Tyler 2026-11-22: "10 without premium 12 with"; was 8 h free) */
    if (cap.free !== 10 * 3600000 || cap.premium !== 12 * 3600000) problems.push(`STAMINA_MAX_MS is ${JSON.stringify(cap)}, not 10 h free / 12 h premium`);
    if (st(10000, 2000, true, cap.free) !== 8000 || st(1000, 2000, true, cap.free) !== 0) problems.push('a hunting interval does not drain 1:1 to 0');
    if (st(cap.free - 1000, 2000, false, cap.free) !== cap.free) problems.push('resting does not stop at the cap');
    if (st(cap.premium, 2000, false, cap.free) !== cap.premium) problems.push('resting LOWERED a pool above the free cap (a lapse must keep banked stamina)');
    const out = runCut(M, () => [memberIn(M, 'a', { stamina: 5 * 2000 })], 120000, []);
    const r = out.outs[0] && out.outs[0].members[0];
    if (!r || !r.hunt.ended || r.hunt.ended.reason !== 'stamina' || r.hunt.swing_to !== 5) {
      problems.push(`a five-swing pool ended ${JSON.stringify(r && r.hunt.ended)} after ${r && r.hunt.swing_to} swings, not stamina after 5`);
    }
    /* EVERY SWING OF A HUNT DRAINS (no knockout to rest in): the pool = start − paid. */
    const all = runCut(M, () => [memberIn(M, 'a', { stamina: 3600000, staminaMax: cap.free })], 600000, []);
    const k = all.outs[0] && all.outs[0].members[0];
    if (!k || k.hunt.stamina !== Math.max(0, 3600000 - k.hunt.paid_ms) || 'down_ms' in k.hunt) {
      problems.push(`a pool of 1 h after ${k && k.hunt.paid_ms} ms paid is ${k && k.hunt.stamina} (or the proposal still carries down_ms)`);
    }
    /* The client (src/session/envelope.js): the server's pool, REPLACED by each
       envelope — never kept past one that no longer states it. */
    const pool = { ms: 1234, at: new Date(T0).toISOString(), max_ms: cap.free, hunting: true };
    const r1 = M.ENV.applyEnvelope({ version: 0, data: { stamina: { ms: 1 } }, residue: {} },
      { ok: true, version: 1, state: {}, stamina: pool }).record;
    if (!r1 || JSON.stringify(r1.data.stamina) !== JSON.stringify(pool)) {
      problems.push(`the client did not take the server's pool: ${JSON.stringify(r1 && r1.data.stamina)}`);
    }
    const r2 = M.ENV.applyEnvelope(r1, { ok: true, version: 2, state: {} }).record;
    if (r2 && 'stamina' in r2.data) problems.push('the client kept a pool the next envelope no longer states');
    return problems;
  },

  'SUPPLY-RULE': async (M) => {
    const problems = [];
    const t = tier1(M);
    const hs = (o) => M.AR.newHuntSession(Object.assign({ id: 'x', bag: {}, basics: t.basics, purse: 1000, goldFloor: 0 }, o));
    if (M.HSD.ON_EMPTY.default !== 'switch' || !M.HSD.ON_EMPTY.modes.includes('end')) problems.push(`ON_EMPTY is ${JSON.stringify(M.HSD.ON_EMPTY)}, not default switch with end opt-in`);
    /* A SLOT NAMES ONE ITEM (Tyler 2026-10-21): a crafted food is the hero's own stack, free. */
    const own = hs({ bag: { cooked_shrimp: { loaded: 5 }, cooked_trout: { loaded: 5 } } });
    const l1 = M.AR.resolveLine(own, 'cooked_shrimp');
    if (l1.id !== 'cooked_shrimp' || l1.source !== 'own' || l1.price !== 0) problems.push(`a crafted food is not its own stack, free: ${JSON.stringify(l1)}`);
    if (M.AR.lineAmount(own, l1) !== M.CD.CONSUMABLES.cooked_shrimp.amount) problems.push('an own food does not restore its item\'s amount');
    if (!M.AR.takeLine(own, l1, 0) || own.bag.cooked_shrimp.left !== 4 || own.tally.supplies.cooked_shrimp !== 1) problems.push('an own use did not leave the bag once');
    /* A crafted food with none left is NONE: never a store row the slot did not name. */
    const dryOwn = M.AR.resolveLine(hs({}), 'cooked_shrimp');
    if (dryOwn.id || dryOwn.why !== 'none') problems.push(`an empty crafted line bought something: ${JSON.stringify(dryOwn)}`);
    /* Under supply_source `store` a crafted slot is STILL its own stack (hunt-sessions.js SUPPLY_SOURCE). */
    const l1s = M.AR.resolveLine(hs({ supplySource: 'store', bag: { cooked_shrimp: { loaded: 5 } } }), 'cooked_shrimp');
    if (l1s.source !== 'own') problems.push(`a store-sourced hero with food in its bag bought instead: ${JSON.stringify(l1s)}`);
    /* THE STORE ROW A SLOT NAMES, under the default switch, at the catalogue price, restoring ITS amount. */
    const store = hs({});
    const l2 = M.AR.resolveLine(store, t.shop.heal);
    const row = t.basics[t.shop.heal];
    if (l2.id !== t.shop.heal || l2.source !== 'store' || l2.price !== row.price) problems.push(`a store food slot did not buy its row at its price: ${JSON.stringify(l2)}`);
    if (M.AR.lineAmount(store, l2) !== row.heals) problems.push(`a store food restores ${M.AR.lineAmount(store, l2)}, its row says ${row.heals}`);
    if (!M.AR.takeLine(store, l2, 0) || store.purse !== 1000 - row.price || store.tally.bought[t.shop.heal] !== 1) problems.push('a store use was not paid once from the purse');
    if (M.AR.resolveLine(hs({ onEmpty: 'end' }), t.shop.heal).source) problems.push('the store sold under the hero\'s `end`');
    /* A dry purse ends gold_out; the floor is kept; cover sells junk only, cheapest first. */
    const dry = hs({ purse: row.price - 1 });
    const l3 = M.AR.resolveLine(dry, t.shop.heal);
    if (l3.why !== 'gold_short') problems.push(`a purse short of the price answered ${JSON.stringify(l3)}`);
    if (M.AR.canAfford(hs({ purse: 100, goldFloor: 50 }), 60)) problems.push('a use was affordable below the gold floor');
    const cov = hs({ purse: 0, cover: { a_junk: { unit: 5, avail: 10 }, b_junk: { unit: 2, avail: 10 } } });
    M.AR.sellToCover(cov, 4);
    if (cov.tally.covered.b_junk !== 2 || cov.tally.covered.a_junk) problems.push(`sell-to-cover did not sell the cheapest first: ${JSON.stringify(cov.tally.covered)}`);
    if (M.HSD.coverSellable({ type: 'resource' }, false) || !M.HSD.coverSellable({ type: 'resource', junk: true }, false)) problems.push('sell-to-cover sells something other than junk');
    /* THE COINS REACH THE PURSE: a hero one coin short of the store's food, at full HP, can buy
       food once a kill has paid — without its coins the first meal it needs ends the hunt gold_out.
       Kobold Toshers (Level 13, the Sewer's) bite a Level-9 hero hard enough to need food, after a few kills; the cellar's
       rats never do, nor since the formula (lane/b-ground-formula-2: the Sewer is a gentle ground) its Drain Rats (68 kills,
       no meal in 30 min; the Toshers: 58 kills, 6 meals). */
    /* Its bar eats the store's food under 40% HP (no drink slot), so the first meal comes after kills have paid coins. */
    const poorBar = [{ action: { type: 'consume', id: t.shop.heal }, conditions: [{ metric: 'self_hp_pct', op: 'lt', value: 40 }], join: 'and' }];
    /* NO MONSTER CASTS HERE (noCasts): the Tosher's Muck Fling (lane/d-spell-tuning) puts this Level 9 hero under 40% before its first
       coin, and one coin short it then ends gold_out after one kill, as ruled. This arm's subject is the coin reaching the purse. */
    const out = noCasts(M, () => runCut(M, () => [memberIn(M, 'a', { level: 9, gold: row.price - 1, bar: poorBar })], 1800000, [], groundWith(M, 'kobold_tosher')));
    const ms = out.outs.flatMap((o) => o.members);
    /* FOOD buys only: a 6 g store drink is affordable from the purse alone (designer 2026-10-17), so a drink buy proves nothing about the coins. */
    const tl = ms.reduce((a, x) => a + Object.entries(x.hunt.buys || {}).reduce((n, [id, q]) => n + ((t.basics[id] || {}).kind === 'heal' ? q : 0), 0), 0);
    const kills = ms.reduce((a, x) => a + x.delta.journal.meta.kills, 0);
    const end = ms.find((x) => x.hunt.ended);
    /* A DRINK THE PURSE CANNOT BUY ONLY GOES WITHOUT: a broke hero that wants to drink
       but never needs food hunts on (spec §3.4 #7); only an unaffordable FOOD ends gold_out.
 */
    /* Store by slot (2026-11-07): the drink is the bar's own slot, asked for on every step (mana at or below 100%). */
    const thirstyBar = [{ action: { type: 'consume', id: t.shop.mana }, conditions: [{ metric: 'self_mana_pct', op: 'lte', value: 100 }], join: 'and' }];
    const thirsty = runCut(M, () => [memberIn(M, 'a', { level: 40, gold: 0, bar: thirstyBar })], 600000, []);
    const tEnd = thirsty.outs.flatMap((o) => o.members).find((x) => x.hunt.ended);
    if (tEnd && tEnd.hunt.ended.reason === 'gold_out') problems.push('a broke hero that only wanted a drink ended gold_out');
    if (!(kills > 0)) problems.push(`CONTROL: the poor hero killed nothing (${JSON.stringify(end && end.hunt.ended)}, ${ms.length} windows, ${JSON.stringify(ms.map((x) => x.hunt.buys))})`);
    else if (!(tl > 0)) problems.push(`a hero one coin short bought no food after ${kills} kills (ended ${JSON.stringify(end && end.hunt.ended)}) — kill coins do not reach the purse`);
    return problems;
  },

  /* ECON-1 (designer 2026-10-17, Tyler's rule: gold + common drops pay the supplies,
     profit comes from rares). A melee hero at the bottom of the sewer's band (Level 8,
     Bronze Sword, 0 gold, the kit's 20 cooked shrimp) hunts drain rats for an hour on the
     store's drinks: it never ends gold_out, and the coins its kills drop pay every drink it
     buys. At the old 90 g Thin Turnip Juice it ended gold_out at 1:54. (Core rebuild: the
     cellar's rats cost a hero in its band no supplies at all, so the cellar proves nothing.) */
  'ECON-1': async (M) => {
    const problems = [];
    /* THE MANA IT SPENDS (lane/c-spell-rule, 2026-11-21): the harness hero is a hammer, whose default bar was Power Strike and Cleave from
       Level 1. Cleave merged into Sweeping Blow (Tyler 32-2), and on its new slot's rule (2 or more beside) the fresh hammer spent half the
       mana and never drank, so this scenario proved nothing about the drinks. Its bar here is its default one with Sweeping Blow on any one
       beside it, Cleave's old rule: the same mana a fresh melee hero spent, so the coins still have drinks to pay for. */
    const defaults = M.SPAWN.heroSetup({ weaponType: 'hammer', options: {}, bar: [], partyRoles: ['melee_dps'] }).slots.map((r) => r.slot);
    const bar = defaults.map((s) => (s.action.type === 'ability' && s.action.id === 'turning_cut' ? { ...s, conditions: [] } : s));
    const fresh = () => [memberIn(M, 'a', { level: 8, gold: 0,
      bag: { cooked_shrimp: { loaded: 20 } }, equipment: { weapon: 'bronze_sword' }, bar })];
    const cuts = Array.from({ length: 5 }, (_, i) => T0 + (i + 1) * 600000);
    const out = runCut(M, fresh, 3600000, cuts, groundWith(M, 'drain_rat'));
    const ms = out.outs.flatMap((o) => o.members);
    const price = (id) => (M.SB.BASIC_INDEX[id] || {}).price || 0;
    let drinks = 0; let drinkGold = 0; let coins = 0; let kills = 0;
    for (const x of ms) {
      for (const [id, n] of Object.entries(x.hunt.buys || {})) if ((M.SB.BASIC_INDEX[id] || {}).kind === 'mana') { drinks += n; drinkGold += n * price(id); }
      coins += x.delta.gold || 0;
      kills += x.delta.journal.meta.kills;
    }
    const end = ms.find((x) => x.hunt.ended);
    if (!(kills > 0)) problems.push('CONTROL: the fresh hero killed nothing');
    if (!(drinks > 0)) problems.push('CONTROL: the fresh melee hero bought no drink (its bar spends no mana?)');
    if (end) problems.push(`a fresh melee hero's hour ended ${JSON.stringify(end.hunt.ended)} after ${kills} kills (${drinks} drinks, ${drinkGold} g)`);
    if (!(drinkGold <= coins)) problems.push(`a fresh melee hero's drinks cost ${drinkGold} g an hour against ${coins} g of kill coins`);
    return problems;
  },

  SPLIT: async (M) => {
    const problems = [];
    const { splitEven, itemOwner } = M.PS;
    for (const [t, n] of [[0, 1], [7, 1], [7, 2], [10, 3], [101, 4]]) {
      for (const from of [0, 1, 2, 5, -1]) {
        const s = splitEven(t, n, from);
        const rest = t - Math.floor(t / n) * n, first = ((from % n) + n) % n;
        if (s.length !== n || s.reduce((a, b) => a + b, 0) !== t || s.some((x, i) => x !== Math.floor(t / n) + (((i - first + n) % n) < rest ? 1 : 0))) {
          problems.push(`splitEven(${t}, ${n}, ${from}) = ${JSON.stringify(s)}`);
        }
      }
    }
    /* NO SEAT IS FAVOURED: four heroes on the cellar's small-coin kills take even coin. The whole remainder to seat 0
       paid it 1,549 gp of 2,089 on the Mill Cellar (the party soak, 2026-10-31). */
    const roles4 = ['melee_dps', 'melee_dps', 'melee_dps', 'melee_dps'];
    const four = runCut(M, () => ['a', 'b', 'c', 'd'].map((key, seat) => memberIn(M, key, { unitId: null, seat, partyRoles: roles4 })), 1800000, []);
    const coin4 = { a: 0, b: 0, c: 0, d: 0 };
    for (const x of four.outs.flatMap((o) => o.members)) coin4[x.key] += x.delta.gold || 0;
    const vals4 = Object.values(coin4), mean4 = vals4.reduce((a, b) => a + b, 0) / 4;
    if (!(mean4 > 0)) problems.push('CONTROL: the four heroes earned no coin');
    if (Math.max(...vals4) - Math.min(...vals4) > 0.25 * mean4) problems.push(`four heroes' coin ${JSON.stringify(coin4)} is not even`);
    if ([0, 1, 2, 3, 4].map((k) => itemOwner(k, 3, 2)).join() !== '2,0,1,2,0') problems.push('items do not go round-robin from the offset');
    problems.push(...rareRollRules(M));
    /* Two heroes: both are paid, and neither more than its share plus the remainders (one a kill). */
    const out = runCut(M, () => [memberIn(M, 'a', { unitId: null, seat: 0, partyRoles: ['melee_dps', 'melee_dps'] }),
      memberIn(M, 'b', { unitId: null, seat: 1, partyRoles: ['melee_dps', 'melee_dps'] })], 900000, []);
    const ms = out.outs.flatMap((o) => o.members);
    const g = { a: 0, b: 0 }; const items = { a: 0, b: 0 }; let kills = 0;
    for (const x of ms) {
      g[x.key] += x.delta.gold || 0;
      items[x.key] += Object.values(x.delta.items || {}).reduce((s, n) => s + n, 0);
      if (x.key === 'a') kills += x.delta.journal.meta.kills;
    }
    if (!(kills >= 4)) problems.push(`CONTROL: the pair killed ${kills}`);
    if (!(g.a > 0 && g.b > 0) || Math.abs(g.a - g.b) > kills) problems.push(`gold split ${JSON.stringify(g)} over ${kills} kills is not even`);
    if (!(items.a > 0 && items.b > 0)) problems.push(`loot went to one hero only: ${JSON.stringify(items)}`);
    if (ms.filter((x) => x.key === 'b').reduce((a, x) => a + x.delta.journal.meta.kills, 0) !== kills) problems.push('the two heroes journalled different kill counts for one instance');
    /* THE RARE ROLL, BOTH PATHS: the cellar's rats carry ten 5% Crown Shard rows (each a rare). One span (the browser
       closed) and the same hunt cut at odd instants (viewed) roll the same rares to the same heroes, each Crown Shard
       is the roll winner's, and with two heroes the rotation alternates: a roll, then the other hero's without dice. */
    const rat = M.MONSTERS.rat;
    const rareCat = { ...M.MONSTERS, rat: { ...rat, drops: [...rat.drops, ...Array.from({ length: 10 }, () => ({ id: 'crown_shard', ch: 0.05 }))] } };
    const pair = () => [memberIn(M, 'a', { unitId: null, seat: 0, partyRoles: ['melee_dps', 'melee_dps'] }),
      memberIn(M, 'b', { unitId: null, seat: 1, partyRoles: ['melee_dps', 'melee_dps'] })];
    const rareRun = (cuts) => {
      const o = runCut(M, pair, 900000, cuts, { monsters: rareCat });
      const rolls = o.outs.flatMap((x) => x.events.filter((e) => e.type === 'rare_roll'));
      const shards = { a: 0, b: 0 };
      for (const x of o.outs.flatMap((y) => y.members)) shards[x.key] += (x.delta.items || {}).crown_shard || 0;
      const unitOf = Object.fromEntries(o.outs.flatMap((y) => y.members).filter((x) => Number.isInteger(x.hunt.unit_id)).map((x) => [x.hunt.unit_id, x.key]));
      return { rolls, shards, unitOf };
    };
    const span = rareRun([]);
    const viewed = rareRun([T0 + 7001, T0 + 33333, T0 + 101101, T0 + 250007, T0 + 499999, T0 + 777777]);
    const won = { a: 0, b: 0 };
    for (const e of span.rolls) won[span.unitOf[e.u]] = (won[span.unitOf[e.u]] || 0) + 1;
    if (!(span.rolls.length >= 4)) problems.push(`CONTROL: the pair rolled for ${span.rolls.length} rares in 15 minutes`);
    if (canon(won) !== canon(span.shards)) problems.push(`the Crown Shards went ${canon(span.shards)} but the rolls were won ${canon(won)}`);
    span.rolls.forEach((e, i) => {
      const odd = i % 2 === 1;
      if (odd && (e.u === span.rolls[i - 1].u || canon(e.rolls) !== '{}')) problems.push(`rare roll ${i} went to ${e.u} with ${canon(e.rolls)} after ${span.rolls[i - 1].u} won (the other hero, no dice)`);
      if (!odd && Object.keys(e.rolls).length !== 2) problems.push(`rare roll ${i} rolled ${canon(e.rolls)} (a fresh rotation: both heroes roll)`);
    });
    const sig = (r) => canon({ rolls: r.rolls.map((e) => [e.atMs, e.u, e.item, e.rolls, e.reroll || null]), shards: r.shards });
    if (sig(span) !== sig(viewed)) problems.push(`the viewed cut rolled differently from one span ${firstDiff(sig(span), sig(viewed))}`);
    return problems;
  },

  /* THE RARE-DROP MOMENT (Tyler, super-rare drop moments): a carrier's rare dropped in a settle reaches the hero
     who owns it, as the window's world event the timeline plays (the alert, the float, the log line: rare_drop
     with u = that hero's unit) and as the session's hint (hints.rare_drop, the journal row), whether the
     browser was closed (one span) or viewed (cut windows). */
  'RARE-DROP': async (M) => {
    const problems = [];
    const rat = M.MONSTERS.rat;
    /* Four 5% rows (a rare: two were ~3 shards expected): the CONTROL (two or more in 15 minutes) no longer hangs on
       one roll; with two, a lap a few seconds shorter (report #69's walk-on) left 1. */
    const shard = { id: 'crown_shard', ch: 0.05 };
    const rareCat = { ...M.MONSTERS, rat: { ...rat, drops: [...rat.drops, shard, shard, shard, shard] } };
    const one = (cuts) => {
      const o = runCut(M, () => [memberIn(M, 'a', { unitId: null })], 900000, cuts, { monsters: rareCat });
      const drops = o.outs.flatMap((x) => x.events.filter((e) => e.type === 'rare_drop'));
      const units = new Set(o.outs.flatMap((x) => x.members).map((x) => x.hunt.unit_id).filter(Number.isInteger));
      const hints = o.outs.flatMap((x) => x.members).flatMap((x) => (x.hunt.hints && x.hunt.hints.rare_drop) || []);
      const shards = o.outs.flatMap((x) => x.members).reduce((n, x) => n + ((x.delta.items || {}).crown_shard || 0), 0);
      const timeline = o.outs.flatMap((x) => M.HT.huntTimeline(x.track, x.events, T0, x.settledTo, x.settledTo, x.units).hunt_events)
        .filter((e) => e.type === 'rare_drop');
      return { drops, units, hints, shards, timeline };
    };
    const span = one([]);
    const viewed = one([T0 + 7001, T0 + 133333, T0 + 499999]);
    if (!(span.shards >= 2)) return ['CONTROL: the hero looted ' + span.shards + ' Crown Shards in 15 minutes'];
    if (span.drops.length !== span.shards) problems.push(span.shards + ' Crown Shards looted, ' + span.drops.length + ' rare_drop world events');
    if (span.drops.some((e) => e.item !== 'crown_shard' || !span.units.has(e.u) || !Number.isInteger(e.atMs))) problems.push('a rare_drop does not name the hero and the item: ' + canon(span.drops[0]));
    if (span.timeline.length !== span.drops.length || span.timeline.some((e) => typeof e.id !== 'string')) problems.push('the timeline carries ' + span.timeline.length + ' rare drops of ' + span.drops.length);
    if (span.hints.length !== span.shards || span.hints.some((h) => h.item !== 'crown_shard' || !Number.isInteger(h.at))) problems.push('the session hints carry ' + canon(span.hints) + ' for ' + span.shards + ' shards');
    const sig = (r) => canon(r.drops.map((e) => [e.atMs, e.u, e.item]));
    if (sig(span) !== sig(viewed)) problems.push('the viewed cut dropped its rares differently ' + firstDiff(sig(span), sig(viewed)));
    return problems;
  },

  DEATH: async (M) => {
    const problems = [];
    /* A Level-10 hero at 20 HP, nothing to eat, no store (end): it dies to the fixture's foes. */
    const S5 = (k) => M.XP.skillXpForLevel(k, 5) + 400;
    const weak = () => [memberIn(M, 'a', { level: 5, levelXp: M.XP.charXpForLevel(5) + 800, skills: { melee: S5('melee'), defense: S5('defense') }, hp: 5, empty: 'end' })];
    const away = runCut(M, weak, 600000, [], deadlyOf(M));
    const ms = away.outs.flatMap((o) => o.members);
    const dead = ms.find((x) => x.summary.deathLog.length);
    if (!dead) return [`CONTROL: the weak hero never died (${away.outs.length} windows)`];
    const d = dead.summary.deathLog[0];
    if (ms.reduce((a, x) => a + x.summary.deathLog.length, 0) !== 1) problems.push('the hero died more than once in one hunt');
    if (!dead.delta.deaths || dead.delta.deaths.length !== 1 || 'recovery_ms' in dead.delta.deaths[0] || 'resume_hp' in dead.delta.deaths[0]) {
      problems.push(`the death row is ${JSON.stringify(dead.delta.deaths)} (one row, no recovery fields)`);
    }
    if ('recovering_until' in dead.delta) problems.push('a death still stamps a recovery line');
    if (!dead.hunt.ended || dead.hunt.ended.reason !== 'died') problems.push(`the death ended the hunt ${JSON.stringify(dead.hunt.ended)}, not died`);
    else if (Date.parse(dead.hunt.ended.at) !== Math.ceil((d.atMs - T0) / 2000) * 2000 + T0 && Date.parse(dead.hunt.ended.at) !== Math.floor((d.atMs - T0) / 2000) * 2000 + T0 + 2000) {
      problems.push(`the hunt ended at ${dead.hunt.ended.at}, not the boundary after the death (${new Date(d.atMs).toISOString()})`);
    }
    if (dead.delta.hp !== dead.maxHp) problems.push(`a dead hero came home at ${dead.delta.hp} of ${dead.maxHp} HP — back in town at full`);
    /* A DEATH STOPS THE HERO WHERE IT FELL (every end now comes home at full HP, so the HP above no longer tells a
       death from a hero that got back up): from the death instant to its end the dead hero takes no step, lands no
       blow and is dealt none, with the browser closed (one span) and viewed (the cuts below). */
    const stillActs = (run) => {
      const m = run.outs.flatMap((o) => o.members).find((x) => x.summary.deathLog.length);
      if (!m) return 'never died';
      const id = m.summary.unitIdEver; const at = m.summary.deathLog[0].atMs;
      const steps = run.outs.flatMap((o) => o.track || []).filter((s) => s.u === id && s.atMs > at).length;
      const blows = run.outs.flatMap((o) => o.events || []).filter((e) => e.atMs > at && (e.u === id || e.t === id)
        && ['dmg', 'miss', 'kill', 'heal', 'cast', 'shot', 'status_tick', 'shield', 'challenge', 'mark'].includes(e.type)).length;
      return steps || blows ? `${steps} step(s) and ${blows} blow(s) after its death at +${at - T0} ms` : null;
    };
    const awayActs = stillActs(away);
    if (awayActs) problems.push(`browser closed: the dead hero acted on: ${awayActs}`);
    const loss = dead.hunt.death_xp && dead.hunt.death_xp[0];
    if (!loss || !(loss.level > 0) || !(loss.melee > 0)) problems.push(`the death cost ${JSON.stringify(loss)}, not the Level and the combat skills`);
    /* ATTENDED: the same hunt cut at odd instants (one of them inside the death's swing) dies the same way. */
    const cutAt = [T0 + 7001, T0 + 33333, d.atMs - 700, d.atMs + 500, d.atMs + 1999];
    const att = runCut(M, weak, 600000, cutAt, deadlyOf(M));
    const am = att.outs.flatMap((o) => o.members);
    const ad = am.find((x) => x.summary.deathLog.length);
    const sig = (x) => x && canon({ at: x.summary.deathLog[0].atMs, m: x.summary.deathLog[0].monster, end: x.hunt.ended, dx: x.hunt.death_xp });
    if (sig(ad) !== sig(dead)) problems.push(`the attended cut died differently from one span ${firstDiff(sig(dead) || '', sig(ad) || '')}`);
    const attActs = stillActs(att);
    if (attActs) problems.push(`viewed: the dead hero acted on: ${attActs}`);
    return problems;
  },

  'PARTY-DEATH': async (M) => {
    const problems = [];
    const roles = ['melee_dps', 'melee_dps'];
    /* the survivor's box (All come home) is on: a death still sends only the fallen hero home (lane/bag-full-party, ENDS_ALONE) */
    const out = runCut(M, () => [memberIn(M, 'a', { seat: 0, level: 1, skills: {}, hp: 5, empty: 'end', partyRoles: roles }),
      memberIn(M, 'b', { seat: 1, level: 60, partyRoles: roles, together: true })], 600000, [], deadlyOf(M));
    const ms = out.outs.flatMap((o) => o.members);
    const endOf = (k) => (ms.find((x) => x.key === k && x.hunt.ended) || {}).hunt;
    const a = endOf('a'); const b = endOf('b');
    if (!a || a.ended.reason !== 'died') return [`CONTROL: the weak member ended ${JSON.stringify(a && a.ended)}`];
    if (b && (b.ended.reason === 'party_member_died' || b.ended.at === a.ended.at)) problems.push(`the survivor went home with the death: ${JSON.stringify(b.ended)}`);
    /* it hunts past the death: paid for more of the span than the fallen hero lasted, and it kills more */
    const paid = (k) => ms.filter((x) => x.key === k).reduce((n, x) => n + x.hunt.paid_ms, 0), kills = (k) => ms.filter((x) => x.key === k).reduce((n, x) => n + x.summary.kills, 0);
    if (!(paid('b') > Date.parse(a.ended.at) - T0) || !(kills('b') > kills('a'))) problems.push(`the survivor stopped with the death (paid ${paid('b')} ms, ${Date.parse(a.ended.at) - T0} ms to the death; kills ${kills('b')} / ${kills('a')})`);
    if (ms.some((x) => x.key === 'b' && (x.summary.deathLog.length || (x.hunt.death_xp || []).length))) problems.push('the survivor paid for a death it did not have');
    return problems;
  },

  /* WHEN A HERO DIES OR FILLS ITS BAG (1913-party-fall-together.sql; owner 2026-12-23, one of four hunted on alone all night): the party's second
     line, each hero's fallTogether. A death sends the ticked home `party_member_died` at its boundary, a full bag `party_member_left`, an unticked
     hero hunts on, and the first line (leaveTogether) answers neither. The same ends however the windows are cut. A hero whose own end falls on the
     death's boundary keeps its own reason (the swing that kills never names the others: only the boundary knows who else is done). A Leave still
     moves nobody, and a stamina end is not this line's. */
  'PARTY-FALL-RULE': async (M) => {
    const problems = [], roles = ['melee_dps', 'melee_dps', 'melee_dps'], SPAN = 300000;
    const endsOf = (out) => { const e = {}; for (const p of out.outs.flatMap((o) => o.members)) if (p.hunt.ended) e[p.key] = p.hunt.ended; return e; };
    const weak = { level: 1, skills: {}, hp: 5, empty: 'end' };
    const party = (a, b, c) => () => [a, b, c].map((o, i) => memberIn(M, 'abc'[i], { seat: i, level: 60, partyRoles: roles, ...o }));
    const deadly = deadlyOf(M), die = (cuts, c = {}) => endsOf(runCut(M, party(weak, { fall: true }, { together: true, ...c }), SPAN, cuts, deadly));
    const d = die([]);
    if (!d.a || d.a.reason !== 'died') return [`CONTROL: the weak hero ended ${canon(d)}`];
    if (!d.b || d.b.reason !== 'party_member_died' || d.b.at !== d.a.at) problems.push(`a death under Everyone Returns ended the ticked hero ${canon(d.b)}, want party_member_died at ${d.a.at}`);
    if (d.c) problems.push(`a death sent home a hero whose party keeps hunting: ${canon(d.c)}`);
    const D = Date.parse(d.a.at);
    for (const cuts of [[D - 1], [D], [D + 1], [D - 2001], [T0 + 7001, D - 700, D + 1999]]) if (canon(die(cuts)) !== canon(d)) problems.push(`the death cut at ${cuts.map((t) => t - T0)} ms ends ${canon(die(cuts))}, one span ${canon(d)}`);
    /* c's stamina runs dry on the very boundary the death ends at, c ticked too: it went home out of stamina */
    for (const cuts of [[], [D - 1], [D - 700]]) {
      const e = die(cuts, { fall: true, stamina: D - T0 });
      if (!e.c || e.c.reason !== 'stamina' || e.c.at !== d.a.at || !e.b || e.b.reason !== 'party_member_died') problems.push(`a hero out of stamina at the death's instant ended ${canon(e)} (cut ${cuts.map((t) => t - T0)}), want its own reason`);
    }
    /* a full bag: c's one space takes the first new kind it finds */
    const full = endsOf(runCut(M, party({ fall: true }, { together: true }, { extra: { bagCap: 1 } }), SPAN * 4, []));
    if (!full.c || full.c.reason !== 'bag_full') problems.push(`CONTROL: the hero with one space ended ${canon(full)}`);
    else if (!full.a || full.a.reason !== 'party_member_left' || full.a.at !== full.c.at || full.b) problems.push(`a full bag ended ${canon(full)}, want the ticked hero party_member_left with it and the other hunting`);
    /* not this line's: stamina, and a Leave */
    const other = endsOf(runCut(M, party({ fall: true }, { stamina: 61000 }, {}), SPAN, []));
    if (!other.b || other.b.reason !== 'stamina' || other.a || other.c) problems.push(`a hero out of stamina ended ${canon(other)} under the line for deaths and bags alone`);
    const left = endsOf(runCut(M, () => { const l = party({ fall: true }, {}, {})(); l[1].huntSession.leaveAtMs = T0 + 61000; return l; }, SPAN, []));
    if (!left.b || left.b.reason !== 'left' || left.a || left.c) problems.push(`a Leave ended ${canon(left)}, want only its own hero`);
    return problems;
  },

  /* THE PARTY'S ONE RULE IN THE ENGINE (1093-party-rule.sql: All come home, each hero's leaveTogether). One member runs out (its
     stamina, `out`): every ticked other ends `party_member_left` at that boundary, paid for every swing up to it; an unticked hero
     hunts on; a ticked hero keyed BEFORE the one out ends there too, not a swing later; a hero with its own end at that boundary keeps
     its own reason; two ticked heroes each end once (no loop); the same ends however the windows are cut (TICK-1); a read with no box
     is off. A LEAVE IS NEVER A TRIGGER (lane/leave-one-hero, hunt-sessions.js LEAVES_ALONE): the leaver alone goes, ticked or not. */
  'PARTY-LEAVE-RULE': async (M) => {
    const problems = [];
    const tick = M.C.COMBAT_BALANCE.tickMs;
    const LEAVE = T0 + 61000;
    const keys = ['a', 'b', 'c'];
    /* `out`: the members whose stamina runs dry about LEAVE (their own end, a trigger); `leavers`: the members whose Leave lands at LEAVE */
    const party = (together, out, leavers = []) => () => keys.map((k, i) => {
      const m = memberIn(M, k, { seat: i, level: 40, partyRoles: ['melee_dps', 'melee_dps', 'melee_dps'], together: together.includes(k),
        bag: { cooked_shrimp: { loaded: 50, left: 50 } }, ...(out.includes(k) ? { stamina: LEAVE - T0 } : {}) });
      if (leavers.includes(k)) m.huntSession.leaveAtMs = LEAVE;
      return m;
    });
    const rows = (out) => out.outs.flatMap((o) => o.members);
    const endsOf = (out) => { const e = {}; for (const p of rows(out)) if (p.hunt.ended) e[p.key] = p.hunt.ended; return e; };
    const paidOf = (out, k) => rows(out).filter((p) => p.key === k).reduce((s, p) => s + p.hunt.paid_ms, 0);
    const killsOf = (out, k) => rows(out).filter((p) => p.key === k).reduce((s, p) => s + p.summary.kills, 0);
    const endEvents = (out, k) => rows(out).filter((p) => p.key === k).reduce((s, p) => s + p.summary.huntEvents.filter((e) => e.type === 'ended').length, 0);
    const SPAN = 300000;
    /* (a) c runs out of stamina; a (keyed before it) is ticked, b is not */
    const one = runCut(M, party(['a'], ['c']), SPAN, []);
    const e = endsOf(one);
    if (!e.c || e.c.reason !== 'stamina') return [`CONTROL: the hero out of stamina ended ${JSON.stringify(e.c)}`];
    const L = Date.parse(e.c.at);
    if (!e.a || e.a.reason !== 'party_member_left' || e.a.at !== e.c.at) problems.push(`the ticked hero ended ${JSON.stringify(e.a)}, not party_member_left at the leaver's ${e.c.at}`);
    if (e.b) problems.push(`the unticked hero went home: ${JSON.stringify(e.b)}`);
    /* (c) settled first: the cascaded hero is paid every swing up to the leaver's boundary, kills included */
    if (paidOf(one, 'a') !== L - T0) problems.push(`the ticked hero was paid ${paidOf(one, 'a')} ms of the ${L - T0} up to its end`);
    if (!(killsOf(one, 'a') > 0)) problems.push(`CONTROL: the ticked hero killed nothing before it left (${killsOf(one, 'a')})`);
    /* (d) the unticked hero hunts the whole span */
    if (paidOf(one, 'b') !== SPAN || !(killsOf(one, 'b') > killsOf(one, 'a'))) problems.push(`the unticked hero hunted ${paidOf(one, 'b')} ms of ${SPAN} (kills ${killsOf(one, 'b')})`);
    /* TICK-1: the same ends and the same pay however the windows fall around the leaver's boundary */
    for (const cuts of [[L - 1], [L], [L + 1], [L - tick + 1, L + tick - 1], [T0 + 30001, L - 999, L + 2001]]) {
      const cut = runCut(M, party(['a'], ['c']), SPAN, cuts);
      if (canon(endsOf(cut)) !== canon(e) || paidOf(cut, 'a') !== paidOf(one, 'a') || killsOf(cut, 'a') !== killsOf(one, 'a')) {
        problems.push(`cut at ${cuts.map((t) => t - T0)} ms: ends ${canon(endsOf(cut))} / paid ${paidOf(cut, 'a')}, one span ${canon(e)} / ${paidOf(one, 'a')}`);
      }
    }
    /* (e) two ticked heroes: each ends once at the leaver's boundary, and the span runs out */
    const two = runCut(M, party(['a', 'b'], ['c']), SPAN, []);
    const t2 = endsOf(two);
    if (!t2.a || !t2.b || t2.a.reason !== 'party_member_left' || t2.b.reason !== 'party_member_left' || t2.a.at !== t2.c.at || t2.b.at !== t2.c.at) {
      problems.push(`two ticked heroes ended ${canon(t2)}`);
    }
    for (const k of keys) if (endEvents(two, k) !== 1) problems.push(`${k} has ${endEvents(two, k)} end events with two ticked heroes`);
    /* own reason wins: a and c both run out at the same instant, b is ticked */
    const both = endsOf(runCut(M, party(['a', 'b'], ['a', 'c']), SPAN, []));
    if (!both.a || both.a.reason !== 'stamina' || !both.c || both.c.reason !== 'stamina' || !both.b || both.b.reason !== 'party_member_left') {
      problems.push(`two heroes out of stamina and one ticked hero ended ${canon(both)} (each keeps its own reason)`);
    }
    /* A LEAVE PULLS OUT ONLY THAT HERO (lane/leave-one-hero, LEAVES_ALONE): c leaves at LEAVE; a and b, both ticked, hunt the whole span,
       paid for all of it, however the windows fall around the leave */
    const lv0 = runCut(M, party(['a', 'b'], [], ['c']), SPAN, []);
    const lv = endsOf(lv0);
    if (!lv.c || lv.c.reason !== 'left') problems.push(`CONTROL: the leaver ended ${JSON.stringify(lv.c)}`);
    else {
      const LL = Date.parse(lv.c.at);
      if (lv.a || lv.b) problems.push(`a Leave sent the ticked party home: ${canon(lv)} (want only c, left)`);
      for (const k of ['a', 'b']) if (paidOf(lv0, k) !== SPAN) problems.push(`${k} was paid ${paidOf(lv0, k)} ms of the ${SPAN} after c's Leave`);
      for (const cuts of [[LL - 1], [LL], [LL + 1], [LL - tick + 1, LL + tick - 1]]) {
        const cl = endsOf(runCut(M, party(['a', 'b'], [], ['c']), SPAN, cuts));
        if (canon(cl) !== canon(lv)) problems.push(`c's Leave cut at ${cuts.map((t) => t - T0)} ms: ends ${canon(cl)}, one span ${canon(lv)}`);
      }
    }
    /* own reason wins against a STAMPED end too (settle-properties DB-SPLIT, nightly 2026-11-19): a eats its last meal and says
       end (heals_out), b can't pay the store (gold_out, stamped at its next boundary when a window ends first); both ticked, both
       ending at one boundary. a keeps heals_out however the windows are cut: a window ending one ms in must not send it home
       `party_member_left` off b's stamp, when one window reads both own ends at that boundary. */
    const dry = (cuts) => endsOf(runCut(M, () => [
      memberIn(M, 'a', { seat: 0, level: 3, hp: 5, together: true, empty: 'end', bag: { cooked_shrimp: { loaded: 1, left: 1 } } }),
      memberIn(M, 'b', { seat: 1, level: 3, hp: 5, together: true, empty: 'switch', gold: 0 }),
    ], 2001, cuts));
    const dry0 = dry([]);
    if (!dry0.a || dry0.a.reason !== 'heals_out' || !dry0.b || dry0.b.reason !== 'gold_out' || dry0.a.at !== dry0.b.at) {
      problems.push(`CONTROL: the dry pair in one span ended ${canon(dry0)} (want a heals_out and b gold_out at one boundary)`);
    } else {
      for (const cuts of [[T0 + 1], [T0 + 1000], [T0 + tick - 1]]) {
        const dc = dry(cuts);
        if (canon(dc) !== canon(dry0)) problems.push(`the dry pair cut at ${cuts.map((t) => t - T0)} ms ended ${canon(dc)}, one span ${canon(dry0)}`);
      }
      /* A WALKER FLAGGED BY A STAMPED END (moved here from PARTY-LEAVE-DEATH, whose death no longer sends anyone home outside a boss room,
         lane/bag-full-party): ticked d walks in and arrives at the very boundary b's stamped gold_out ends; it goes home on arrival,
         party_member_left, however the windows fall (one ending a ms before that boundary, whose stamp flags it, included) */
      const G = Date.parse(dry0.b.at);
      const dryWalk = (cuts) => endsOf(runCut(M, () => {
        const d = memberIn(M, 'd', { seat: 2, level: 3, together: true });
        d.huntSession.huntFromMs = G; d.huntSession.nextSwingAtMs = G;
        /* b alone in the world: its stamped gold_out is the only trigger (a boundary end beside it would flag d by the boundary's own path) */
        return [memberIn(M, 'b', { seat: 1, level: 3, hp: 5, together: true, empty: 'switch', gold: 0 }), d];
      }, G - T0 + 2 * tick, cuts));
      for (const cuts of [[], [G - 1]]) {
        const dw = dryWalk(cuts);
        if (!dw.d || dw.d.reason !== 'party_member_left' || dw.d.at !== dry0.b.at) problems.push(`a ticked walker arriving as the stamped end lands (cut at ${cuts.map((t) => t - T0)} ms) ended ${JSON.stringify(dw.d)}`);
      }
    }
    /* A KICK SENDS NOBODY HOME (Coordinator ruling 2026-10-23): c, removed by the leader (the read's `kicked`), runs out of stamina
       before its leave lands; a and b, both ticked, hunt on */
    const kickedParty = () => party(['a', 'b'], ['c'])().map((m) => { if (m.key === 'c') { m.huntSession.kicked = true; m.huntSession.leaveAtMs = LEAVE + 10 * tick; } return m; });
    const kick = endsOf(runCut(M, kickedParty, SPAN, []));
    if (!kick.c || kick.c.reason !== 'stamina' || kick.a || kick.b) problems.push(`a kicked member's own end ended ${canon(kick)} (want c stamina, a and b hunting on)`);
    /* WALKING IN (the gap closed 2026-10-23): every hero walks in until W and c has no stamina left, so its hunt ends on
       arrival; the ticked a, arriving beside it, goes home at that instant too; the unticked b joins and hunts. The
       same however the windows are cut around the arrival. */
    const W = T0 + 30000;
    const walk = (cuts) => runCut(M, () => party(['a'], ['c'])().map((m) => {
      m.huntSession.huntFromMs = W; m.huntSession.nextSwingAtMs = W;
      if (m.key === 'c') m.huntSession.staminaMs = 0;
      return m;
    }), SPAN, cuts);
    const wk = endsOf(walk([]));
    if (!wk.c || wk.c.reason !== 'stamina' || !wk.a || wk.a.reason !== 'party_member_left' || wk.a.at !== wk.c.at || wk.b) {
      problems.push(`an empty stamina on the walk in ended ${canon(wk)} (want c stamina and a party_member_left on arrival, b hunting)`);
    }
    for (const cuts of [[W - 1], [W], [W + 1], [T0 + 15000, W + tick]]) {
      const cw = endsOf(walk(cuts));
      if (canon(cw) !== canon(wk)) problems.push(`walk in cut at ${cuts.map((t) => t - T0)} ms: ends ${canon(cw)}, one span ${canon(wk)}`);
    }
    /* a hero still on the road when the end lands (one restarting into the hunt later) is decided the same however the
       windows are cut (it is not sent home: it was not there when the end landed) */
    const ARRIVE = LEAVE + 5 * tick + 7;
    const road = (cuts) => canon(endsOf(runCut(M, () => party(['a'], ['c'])().map((m) => {
      if (m.key === 'a') { m.huntSession.huntFromMs = ARRIVE; m.huntSession.nextSwingAtMs = ARRIVE; }
      return m;
    }), SPAN, cuts)));
    const r0 = road([]);
    for (const cuts of [[LEAVE + tick], [ARRIVE - 1]]) if (road(cuts) !== r0) problems.push(`a hero on the road ended ${road(cuts)} cut at ${cuts.map((t) => t - T0)} ms, ${r0} in one span`);
    /* the deploy-order fuse: a hero whose read carries no box is never sent home */
    if (M.SPAWN.heroSetup({ weaponType: 'sword', options: {}, bar: [], partyRoles: [] }).leaveTogether !== false) problems.push('a hero with no box in its read is on');
    return problems;
  },

  /* LEAVE TOGETHER, A DEATH (lane/bag-full-party: a death sends only that hero home, ENDS_ALONE; 12-targets 2.4): the dying hero's
     partners hunt on, ticked or not, and a ticked hero walking in at the death's instant joins; a leave at the very boundary the death
     ends still sends the ticked partner home, named by the leave (party_member_left), however the two are keyed. */
  'PARTY-LEAVE-DEATH': async (M) => {
    const problems = [];
    const roles = ['melee_dps', 'melee_dps', 'melee_dps'];
    const mk = (leaveAt) => () => {
      const ms = [memberIn(M, 'a', { seat: 0, level: 1, skills: {}, hp: 5, empty: 'end', partyRoles: roles }),
        memberIn(M, 'b', { seat: 1, level: 60, partyRoles: roles, together: true }),
        memberIn(M, 'c', { seat: 2, level: 60, partyRoles: roles })];
      if (leaveAt) ms[2].huntSession.leaveAtMs = leaveAt;
      return ms;
    };
    const ends = (out) => { const e = {}; for (const p of out.outs.flatMap((o) => o.members)) if (p.hunt.ended) e[p.key] = p.hunt.ended; return e; };
    const e = ends(runCut(M, mk(null), 600000, [], deadlyOf(M)));
    if (!e.a || e.a.reason !== 'died') return [`CONTROL: the weak member ended ${JSON.stringify(e.a)}`];
    if (e.b && (e.b.reason === 'party_member_died' || e.b.at === e.a.at)) problems.push(`the ticked survivor went home with the death: ${JSON.stringify(e.b)}`);
    if (e.c && e.c.at === e.a.at) problems.push(`the unticked survivor went home with the death: ${JSON.stringify(e.c)}`);
    /* a ticked hero walking in that arrives at the very instant the death ends the hunt goes home on arrival, however
       the windows fall around it (a window ending between the death and that instant included) */
    const B = Date.parse(e.a.at);
    const withWalker = () => {
      const ms = mk(null)();
      const d = memberIn(M, 'd', { seat: 3, level: 60, partyRoles: roles, together: true });
      d.huntSession.huntFromMs = B; d.huntSession.nextSwingAtMs = B;
      return [...ms, d];
    };
    for (const cuts of [[], [B - 1]]) {
      const wd = ends(runCut(M, withWalker, 600000, cuts, deadlyOf(M)));
      if (wd.d && (wd.d.reason === 'party_member_died' || wd.d.at === e.a.at)) problems.push(`a ticked hero arriving as the death ends the hunt (cut at ${cuts.map((t) => t - T0)} ms) went home: ${JSON.stringify(wd.d)}`);
    }
    /* a hero keyed AFTER the fallen one leaves at the very boundary its death ends: the end the death named stays, and neither the death
       nor the Leave sends the ticked survivor home (lane/leave-one-hero: a Leave pulls out only its hero, LEAVES_ALONE) */
    const late = ends(runCut(M, mk(Date.parse(e.a.at) - 1), 600000, [], deadlyOf(M)));
    if (!late.a || late.a.at !== e.a.at || !late.c || late.c.reason !== 'left' || late.c.at !== e.a.at) problems.push(`CONTROL: the leave keyed after the death ended ${canon(late)}`);
    else if (late.b && late.b.at === e.a.at) problems.push(`a leave keyed after the death at its boundary sent the ticked survivor home: ${JSON.stringify(late.b)}`);
    /* the death comes first: a hero keyed BEFORE the fallen one leaves at the very boundary its death ends, and the ticked survivor hunts on
       (it fell inside the swing; the leave lands at the boundary; neither is a trigger) */
    const mk2 = (leaveAt) => () => {
      /* keyed last, the party's only Melee hero: it pulls (roles.js pickLeader), so the ghouls reach it */
      const mixed = ['mage', 'mage', 'melee_dps'];
      const ms = [memberIn(M, 'a', { seat: 0, level: 60, role: 'mage', partyRoles: mixed }),
        memberIn(M, 'b', { seat: 1, level: 60, role: 'mage', partyRoles: mixed, together: true }),
        memberIn(M, 'c', { seat: 2, level: 1, skills: {}, hp: 5, empty: 'end', partyRoles: mixed })];
      if (leaveAt) ms[0].huntSession.leaveAtMs = leaveAt;
      return ms;
    };
    const g = ends(runCut(M, mk2(null), 600000, [], deadlyOf(M)));
    if (!g.c || g.c.reason !== 'died') return [...problems, `CONTROL: the frail member keyed last ended ${JSON.stringify(g.c)}`];
    const D = Date.parse(g.c.at);
    const f = ends(runCut(M, mk2(D - 1), 600000, [], deadlyOf(M)));
    if (!f.c || f.c.at !== g.c.at || !f.a || f.a.reason !== 'left' || f.a.at !== g.c.at) return [...problems, `CONTROL: the leave at the death's boundary ended ${canon(f)}`];
    if (f.b && f.b.at === g.c.at) problems.push(`a leave at the death's boundary sent the ticked survivor home: ${JSON.stringify(f.b)}`);
    return problems;
  },

  QUIVER: async (M) => {
    const problems = [];
    /* The bar holds one ability that looses no shot, so every arrow is a basic's. A paid rung (ammoPerShot 1) on an iron-tier bow:
       the cut's kept rows (Barbed Arrows left with the bench cut, Iron Arrows is its tier peer; the bow is a real item). */
    const PAID = 'iron_arrows';
    if (!M.ITEMS[PAID] || M.ITEMS[PAID].ammoPerShot !== 1 || !M.ITEMS.longbow) return [`CONTROL: ${PAID} is no paid rung or the longbow is gone`];
    const ranger = (ammo, n) => () => [memberIn(M, 'a', { role: 'ranger', bar: ['hunters_mark'], bag: { [ammo]: { loaded: n, left: n, essential: true } },
      equipment: { weapon: 'longbow', ammo }, empty: 'end', level: 30 })];
    const out = runCut(M, ranger(PAID, 40), 1800000, []);
    const r = out.outs.flatMap((o) => o.members);
    const used = r.reduce((a, x) => a + (x.hunt.uses[PAID] || 0), 0);
    const end = r.find((x) => x.hunt.ended);
    if (used !== 40) problems.push(`a 40-arrow bag loosed ${used} arrows`);
    if (!end || end.hunt.ended.reason !== 'ammo_out') problems.push(`the dry quiver ended ${JSON.stringify(end && end.hunt.ended)}, not ammo_out`);
    /* THE FREE RUNG (ammoPerShot 0): one Bronze Arrow in the bag shoots all window and is never spent. */
    const free = runCut(M, ranger('bronze_arrows', 1), 600000, []);
    const f = free.outs.flatMap((o) => o.members);
    const shots = free.outs.reduce((a, o) => a + o.events.filter((e) => e.type === 'dmg' && e.ability === 'basic').length, 0);
    if (f.some((x) => (x.hunt.uses.bronze_arrows || 0) > 0)) problems.push('the free rung was spent from the bag');
    if (!(shots > 10)) problems.push(`one free arrow shot ${shots} basics in ten minutes — the free rung does not shoot`);
    return problems;
  },

  /* THE HONE (lane c-work-fixes 2026-10-22): a whetstone is worn by the swing clock (ammoPerShot 0.02 =
     one stone every fiftieth swing), the same stones however the settles are cut, and its bonus stops
     on the swing the hunt's last stone wears. Before the fix the engine wore none, at any tier. */
  HONE: async (M) => {
    const problems = [];
    const MB = await import(pathToFileURL(join(M.root, 'src/core/member.js')).href);
    const melee = (n, o) => memberIn(M, 'a', Object.assign({ role: 'melee_dps', level: 40,
      bag: { steel_whetstone: { loaded: n, left: n } }, equipment: { weapon: 'stone_maul', ammo: 'steel_whetstone' } }, o || {}));
    const used = (out) => out.outs.flatMap((o) => o.members).reduce((a, x) => a + (x.hunt.uses.steel_whetstone || 0), 0);
    /* 30 min = 900 swings: 18 stones of 100, in one span and cut at odd instants (TICK-1). */
    const one = used(runCut(M, () => [melee(100)], 1800000, []));
    const cut = used(runCut(M, () => [melee(100)], 1800000, [T0 + 100999, T0 + 250001, T0 + 1000003]));
    if (one !== 18) problems.push(`900 swings wore ${one} steel whetstones, not 18 (0.02 a swing)`);
    if (cut !== one) problems.push(`the cut hunt wore ${cut} stones, the one span ${one}`);
    /* A bag of 3 wears 3, never more. */
    const three = used(runCut(M, () => [melee(3)], 1800000, []));
    if (three !== 3) problems.push(`a bag of 3 stones wore ${three}`);
    /* THE BONUS STOPS on the swing the last stone wears, and a stone not carried pays nothing. */
    const m = MB.memberSide(melee(1, { extra: {} }), { items: M.ITEMS }).member;
    const bare = MB.memberSide(memberIn(M, 'a', { role: 'melee_dps', level: 40, equipment: { weapon: 'stone_maul' } }), { items: M.ITEMS }).member;
    const unpacked = MB.memberSide(melee(0, { bag: {} }), { items: M.ITEMS }).member;
    const hit = (x) => x.snapshot(x.state).maxHit;
    const honed = hit(m);
    if (!(honed > hit(bare))) return problems.concat([`CONTROL: a carried steel whetstone adds no max hit (${honed} vs bare ${hit(bare)})`]);
    m.hs.swingIndex = 49; m.wear(T0);
    if (hit(m) !== honed || m.hs.bag.steel_whetstone.left !== 1) problems.push('swing 49 wore a stone (0.02 wears on the fiftieth)');
    m.hs.swingIndex = 50; m.wear(T0);
    if (m.hs.bag.steel_whetstone.left !== 0) problems.push(`swing 50 left ${m.hs.bag.steel_whetstone.left} stones of 1`);
    if (hit(m) !== hit(bare)) problems.push(`the spent stone still pays: max hit ${hit(m)}, bare ${hit(bare)}`);
    if (hit(unpacked) !== hit(bare)) problems.push(`an equipped but unpacked stone pays: max hit ${hit(unpacked)}, bare ${hit(bare)}`);
    return problems;
  },

  /* THE RUNE SPEND (lane a-rune-spend, 2026-10-23 audit; lane b-spell-core: runes fuel SPELLS only, a caster's basic
     costs mana and trains Magic, arrows fall back to the store), BOTH PATHS: every case settles the same in one span
     (the browser closed) and cut at odd instants (viewed). (1) A Healer's staff with Fire Runes loaded and the store's
     Plain Fire Rune behind them never spends or buys a rune for a basic: each basic spends the role's mana and pays its
     Magic XP. (2) A Mage's wand with Earth Runes loaded never spends one and never ends ammo_out. (3) A slot naming
     Barbed Arrows while Bronze are loaded lands exactly Barbed-loaded's blows (it hit at the loaded ammo's strength).
     (4) An unaffordable store-rune Flame Strike above Power Strike never ends the hunt (it ended gold_out at once).
     (5) A Ranger's 50 Iron Arrows run out and the store's Plain Iron Arrows carry the hunt on (Tyler 10-23: it hunted
     on with no basic attack); with no gold to buy one the hunt ends gold_out (Tyler 10-14). */
  'RUNE-SPEND': async (M) => {
    const problems = [];
    const span = 600000;
    const cuts = [T0 + 7001, T0 + 133333, T0 + 299999, T0 + 450001];
    const ms = (o) => o.outs.flatMap((x) => x.members);
    const unitOf = (o) => (ms(o).find((x) => Number.isInteger(x.hunt.unit_id)) || { hunt: {} }).hunt.unit_id;
    const hits = (o) => { const id = unitOf(o); return o.outs.flatMap((x) => x.events.filter((e) => e.type === 'dmg' && e.ability === 'basic' && e.u === id).map((e) => [e.atMs, e.t, e.amount])); };
    const sum = (o, k) => ms(o).reduce((a, x) => { for (const [id, n] of Object.entries(x.hunt[k] || {})) a[id] = (a[id] || 0) + n; return a; }, {});
    const xp = (o, k) => ms(o).reduce((a, x) => a + ((x.delta.xp || {})[k] || 0), 0);
    const ended = (o) => (ms(o).find((x) => x.hunt.ended) || { hunt: {} }).hunt.ended || null;
    const casts = (o, ab) => o.outs.reduce((a, x) => a + x.events.filter((e) => e.type === 'cast' && e.ability === ab).length, 0);
    const basicMana = (o) => { const id = unitOf(o); return o.outs.reduce((a, x) => a + x.events.filter((e) => e.type === 'shot' && e.u === id).reduce((n, e) => n + (e.mana || 0), 0), 0); };
    const sig = (o) => canon({ hits: hits(o), bought: sum(o, 'buys'), uses: sum(o, 'uses'), ended: ended(o), magic: xp(o, 'magic'), mana: basicMana(o) });
    const both = (label, mk) => {
      const one = runCut(M, mk, span, []);
      const cut = runCut(M, mk, span, cuts);
      if (sig(one) !== sig(cut)) problems.push(`${label}: the viewed cut settled differently from one span ${firstDiff(sig(one), sig(cut))}`);
      return one;
    };
    /* (1) a Healer's staff with three Fire Runes loaded and the store's Plain Fire Rune behind them */
    const fire = both('fire', () => [memberIn(M, 'a', { role: 'healer', level: 50, gold: 5000, bag: { chalked_fire_rune: { loaded: 3, left: 3 } },
      equipment: { weapon: 'maple_staff', ammo: 'chalked_fire_rune' } })]);
    const cost = M.ROLES.HUNT_ROLES.healer.basic.mana;
    if (sum(fire, 'buys').plain_fire_rune) problems.push(`a staff's basics bought ${sum(fire, 'buys').plain_fire_rune} Plain Fire Runes the bar never named`);
    if (sum(fire, 'uses').chalked_fire_rune) problems.push(`the staff's basics spent ${sum(fire, 'uses').chalked_fire_rune} Fire Runes (runes fuel spells only)`);
    if (!(hits(fire).length > 3)) problems.push(`the staff landed ${hits(fire).length} basics`);
    const swings = fire.outs.reduce((a, x) => a + x.events.filter((e) => (e.type === 'dmg' || e.type === 'miss') && e.u === unitOf(fire) && (e.ability || 'basic') === 'basic').length, 0);
    if (basicMana(fire) !== swings * cost) problems.push(`the staff's ${swings} basics spent ${basicMana(fire)} mana, want ${cost} each`);
    /* Magic XP is exactly the mana every cast AND every basic spent, at its multiplier (hunt-rewards.js) */
    const paid = fire.outs.reduce((a, x) => a + x.events.filter((e) => (e.type === 'cast' || e.type === 'shot') && e.u === unitOf(fire) && e.mana > 0 && e.magicXpMult > 0)
      .reduce((n, e) => n + M.XS.magicXpFor(e.mana, e.magicXpMult / 1000), 0), 0);
    if (!(basicMana(fire) > 0) || xp(fire, 'magic') !== paid) problems.push(`the staff trained ${xp(fire, 'magic')} Magic for ${paid} XP of casts and basics`);
    /* a loaded rune adds nothing to the blow: the same staff with no rune at all lands the same blows */
    const bare = runCut(M, () => [memberIn(M, 'a', { role: 'healer', level: 50, gold: 5000, equipment: { weapon: 'maple_staff' } })], span, []);
    if (canon(hits(bare)) !== canon(hits(fire))) problems.push(`a loaded Fire Rune changed the staff's basics ${firstDiff(canon(hits(bare)), canon(hits(fire)))}`);
    /* ...nor a Graven one, where the settle builds the hero (member.js memberSide, combatWorn): the rune is no part of the
       worn set the blow is priced with, nor the hero's loaded ammo. (The Cellar's 8-9 HP monsters die to any staff blow
       and a rune carries no combat stat today, so blows alone cannot see a rune left in the set.) */
    const snapOf = (ammo) => {
      const x = M.MB.memberSide({ key: 'a', equipment: { weapon: 'maple_staff', ...(ammo ? { ammo } : {}) }, skills: { magic: M.XP.skillXpForLevel('magic', 50) },
        levelXp: 0, hp: 100, hero: { role: 'healer' } }, { items: M.ITEMS });
      const n = x.member.snapshot(x.state);
      return canon({ maxHit: n.maxHit, acc: n.acc, ammo: x.member.hero.ammo });
    };
    if (snapOf('graven_rupture_rune') !== snapOf(null)) problems.push(`a loaded Graven Rupture Rune prices the staff's blow: ${snapOf('graven_rupture_rune')} vs bare ${snapOf(null)}`);
    /* (2) a Mage's wand with twenty Earth Runes loaded (no store row behind them), the default supply setting */
    const runes = 20;
    const earth = both('earth', () => [memberIn(M, 'a', { role: 'mage', level: 20, bag: { chalked_earth_rune: { loaded: runes, left: runes, essential: true } },
      equipment: { weapon: 'oak_wand', shield: 'oak_spellbook', ammo: 'chalked_earth_rune' } })]);
    if (ended(earth)) problems.push(`Earth Runes ended a default hunt ${canon(ended(earth))}`);
    /* (every Earth rune spent is an Arcane Barrier's, the Mage's Earth spell: none is a basic's) */
    if ((sum(earth, 'uses').chalked_earth_rune || 0) !== casts(earth, 'arcane_barrier')) problems.push(`the wand spent ${sum(earth, 'uses').chalked_earth_rune} Earth Runes for ${casts(earth, 'arcane_barrier')} Arcane Barriers`);
    /* the wand swung through the ten minutes: more basics than the 20 runes it held (so none can have been rune-fed) and one
       in the span's last respawn (90 s). Read off the fixture, not a count of 30: the formula's 6 HP rats fall to one blow, so
       the ground's respawn holds ten minutes to 30 basics (28 kills, as before the formula; 32 basics when a rat took two). */
    const eh = hits(earth), respawn = groundRow().respawnMs;
    if (!(eh.length > runes) || !(Math.max(...eh.map((x) => x[0])) >= T0 + span - respawn)) {
      problems.push(`the wand landed ${eh.length} basics in ten minutes (want more than its ${runes} runes), the last at +${eh.length ? Math.max(...eh.map((x) => x[0])) - T0 : '-'} ms`);
    }
    /* (3) a Ranger with Steel named on the bar and Bronze loaded, or Steel loaded (its one ability looses no shot,
       so every arrow spent is a basic's). The Steel slot is a RULE (a condition that always holds): a rule fires ahead
       of the worn ammo, and so does a plain bar slot (conditions.js attackOrder, Tyler 2026-12-20: the ammo you pick is the ammo you shoot). */
    const food = { action: { type: 'consume', id: 'salted_shrimp' }, conditions: [{ metric: 'self_hp_pct', op: 'lt', value: 50 }], join: 'and' };
    const ranger = (ammo, bar, bag, o) => () => [memberIn(M, 'a', Object.assign({ role: 'ranger', level: 30, gold: 5000, bar: ['hunters_mark'].concat(bar), bag,
      equipment: { weapon: 'shortbow', ammo } }, o || {}))];
    const quiver = { steel_arrows: { loaded: 2000, left: 2000 }, bronze_arrows: { loaded: 1, left: 1 } };
    const named = both('steel named', ranger('bronze_arrows', [{ action: { type: 'attack_with_item', id: 'steel_arrows' }, conditions: [{ metric: 'self_hp_pct', op: 'lte', value: 100 }], join: 'and' }, food], quiver));
    const loaded = both('steel loaded', ranger('steel_arrows', [food], quiver));
    const bronze = runCut(M, ranger('bronze_arrows', [food], quiver), span, []);
    if (!(hits(loaded).length > 30) || canon(hits(loaded)) === canon(hits(bronze))) problems.push('CONTROL: Steel loaded and Bronze loaded landed the same blows (the arm cannot see the ammo)');
    if (canon(hits(named)) !== canon(hits(loaded))) problems.push(`a Steel slot with Bronze loaded did not land Steel-loaded's blows ${firstDiff(canon(hits(loaded)), canon(hits(named)))}`);
    if (sum(named, 'uses').steel_arrows !== sum(loaded, 'uses').steel_arrows) problems.push(`the Steel slot spent ${sum(named, 'uses').steel_arrows} Steel Arrows, Steel loaded ${sum(loaded, 'uses').steel_arrows}`);
    /* (5) fifty Iron Arrows, then the store; and with no gold the hunt ends gold_out (the fixture's cut keeps a
       hunt that ended settling on, so the two paths are compared up to the window it ends in) */
    const iron = both('iron', ranger('iron_arrows', [food], { iron_arrows: { loaded: 50, left: 50, essential: true } }, { level: 10 }));
    if (sum(iron, 'uses').iron_arrows !== 50 || !(sum(iron, 'buys').plain_iron_arrows > 0) || ended(iron)) {
      problems.push(`50 Iron Arrows did not fall to the store: uses ${canon(sum(iron, 'uses'))}, buys ${canon(sum(iron, 'buys'))}, ended ${canon(ended(iron))}`);
    }
    const toEnd = (o) => {
      const b = {};
      for (const x of o.outs) {
        for (const p of x.members) for (const [id, n] of Object.entries(p.hunt.buys || {})) b[id] = (b[id] || 0) + n;
        if (x.members.some((p) => p.hunt.ended)) break;
      }
      return canon({ b, e: ended(o) });
    };
    /* (no food slot: the arrow alone must end it) */
    const broke0 = ranger('iron_arrows', [], { iron_arrows: { loaded: 5, left: 5, essential: true } }, { level: 10, gold: 0 });
    const poor = runCut(M, broke0, span, []), poorCut = runCut(M, broke0, span, cuts);
    if (toEnd(poor) !== toEnd(poorCut)) problems.push(`iron, no gold: the viewed cut ended differently ${firstDiff(toEnd(poor), toEnd(poorCut))}`);
    if (!ended(poor) || ended(poor).reason !== 'gold_out') problems.push(`a Ranger out of arrows and gold hunted on: ended ${canon(ended(poor))}`);
    /* (4) a tank whose first slot is Flame Strike on the store's rune it cannot pay (the gold floor), then Power Strike */
    const broke = both('broke', () => [memberIn(M, 'a', { role: 'tank', weaponType: 'shield', level: 30, floor: 100000,
      bar: [{ action: { type: 'ability', id: 'flame_strike', store: 'plain_fire_rune' }, conditions: [], join: 'and' }, 'power_strike'] })]);
    if (ended(broke)) problems.push(`an unaffordable store-rune spell ended the hunt ${canon(ended(broke))} while Power Strike could cast`);
    if (!(casts(broke, 'power_strike') > 0)) problems.push('CONTROL: Power Strike never cast');
    if (casts(broke, 'flame_strike')) problems.push(`Flame Strike cast ${casts(broke, 'flame_strike')} times on a store rune the purse could not pay`);
    return problems;
  },

  /* AN IGNORE LIST BINDS ONLY A SLOT THAT AIMS AT MONSTERS (Coordinator 2026-10-23, lane b-spell-content), BOTH
     PATHS (one span = the browser closed, cut at odd instants = viewed). A Healer whose food slot and Greater Mend slot
     each ignore every monster at the ground still eats and heals: the hunt settles exactly as the same bar with no
     ignore list. A Power Strike slot ignoring them all never casts (the control: the list still binds an attack). */
  'IGNORE-AIMS': async (M) => {
    const problems = [];
    const span = 600000;
    const cuts = [T0 + 7001, T0 + 133333, T0 + 299999, T0 + 450001];
    /* every monster kind the fixture ground spawns */
    const all = [...new Set(groundsOf(M).mill_cellar.ground.pockets.flatMap((p) => p.spawns.map((s) => s.monster)))].sort();
    const ms = (o) => o.outs.flatMap((x) => x.members);
    const sum = (o, k) => ms(o).reduce((a, x) => { for (const [id, n] of Object.entries(x.hunt[k] || {})) a[id] = (a[id] || 0) + n; return a; }, {});
    const count = (o, type, ab) => o.outs.reduce((a, x) => a + x.events.filter((e) => e.type === type && (!ab || e.ability === ab)).length, 0);
    const sig = (o) => canon({ mend: count(o, 'cast', 'greater_mend'), heals: count(o, 'heal'), eats: count(o, 'eat'), uses: sum(o, 'uses'), buys: sum(o, 'buys'),
      hp: o.members.map((x) => x.hp) });
    const bar = (ign) => [Object.assign({ action: { type: 'consume', id: 'salted_shrimp' }, conditions: [{ metric: 'self_hp_pct', op: 'lt', value: 60 }], join: 'and' }, ign ? { ignore: all } : {}),
      Object.assign({ action: { type: 'ability', id: 'greater_mend' }, conditions: [{ metric: 'ally_hp_pct', op: 'lt', value: 90, subject: 'lowest' }], join: 'and' }, ign ? { ignore: all } : {})];
    /* (Greater Mend is a Water rune spell: the Healer carries its own) */
    const mk = (ign) => () => [memberIn(M, 'a', { role: 'healer', level: 3, gold: 5000, bar: bar(ign), bag: { chalked_water_rune: { loaded: 500, left: 500 } } })];
    const one = runCut(M, mk(true), span, []);
    const cut = runCut(M, mk(true), span, cuts);
    if (sig(one) !== sig(cut)) problems.push(`the viewed cut settled differently from one span ${firstDiff(sig(one), sig(cut))}`);
    const plain = runCut(M, mk(false), span, []);
    if (!(count(plain, 'cast', 'greater_mend') > 0) || !(count(plain, 'eat') > 0)) problems.push(`CONTROL: the Healer cast ${count(plain, 'cast', 'greater_mend')} Greater Mends and ate ${count(plain, 'eat')} times with no ignore list`);
    if (sig(one) !== sig(plain)) problems.push(`ignoring every monster held back a food or heal slot ${firstDiff(sig(plain), sig(one))}`);
    const strike = runCut(M, () => [memberIn(M, 'a', { role: 'tank', level: 20, gold: 5000,
      bar: [{ action: { type: 'ability', id: 'power_strike' }, conditions: [], join: 'and', ignore: all }] })], span, []);
    if (count(strike, 'cast', 'power_strike')) problems.push(`a Power Strike ignoring every monster cast ${count(strike, 'cast', 'power_strike')} times`);
    return problems;
  },

  /* THE SPELL CONTENT, BOTH PATHS (lane b-spell-content; roadmap p21-p23), at spiders that hurt. A Ranger whose bar
     holds only an unconditioned Mend beside a Healer with Protective Ward and Pestilence: Mend casts only on missing HP (each cast
     heals its caster for something), every Ward lands a shield on the Ranger, Pestilence marks what it hits with
     one stack. A Healer alone with a Greater Mend aimed at YOURSELF heals itself with every cast. One span = the cut
     windows, for both. */
  'SPELL-CONTENT': async (M) => {
    const problems = [];
    const span = 600000;
    const cuts = [T0 + 7001, T0 + 133333, T0 + 299999, T0 + 450001];
    const slot = (id, conditions) => ({ action: { type: 'ability', id }, conditions, join: 'and' });
    const runes = () => ({ chalked_water_rune: { loaded: 500, left: 500 }, chalked_earth_rune: { loaded: 500, left: 500 }, chalked_poison_rune: { loaded: 500, left: 500 } });
    const over = groundWith(M, 'cistern_spider');
    const evs = (o) => o.outs.flatMap((x) => x.events);
    const unitOf = (o, key) => (o.outs.flatMap((x) => x.members).find((p) => p.key === key && Number.isInteger(p.hunt.unit_id)) || { hunt: {} }).hunt.unit_id;
    const sig = (o) => canon(evs(o).filter((e) => ['cast', 'heal', 'shield', 'status_on'].includes(e.type)).map((e) => [e.type, e.atMs, e.u, e.t, e.ability || e.status || '', e.amount || e.stacks || 0]));
    const both = (label, mk, g = over) => {
      const one = runCut(M, mk, span, [], g), cut = runCut(M, mk, span, cuts, g);
      if (sig(one) !== sig(cut)) problems.push(`${label}: the viewed cut settled differently from one span ${firstDiff(sig(one), sig(cut))}`);
      return one;
    };
    const roles = ['ranger', 'healer'];
    /* the Ward at under 99% (lane/refhero-recut, 2026-11-27): the spiders' aim re-derived on the clock's REF_HERO lands less on a Level 20
       Ranger, who still takes blows (it casts its recovery) but never falls under 90% in ten minutes, so the old line cast no Ward at all */
    const party = both('party', () => [
      memberIn(M, 'a', { role: 'ranger', seat: 0, level: 20, partyRoles: roles, bag: { bronze_arrows: { loaded: 1, left: 1 } }, equipment: { ammo: 'bronze_arrows' },
        bar: [slot('bind_wounds', [])] }),
      memberIn(M, 'b', { role: 'healer', seat: 1, level: 20, partyRoles: roles, bag: runes(),
        bar: [slot('protective_ward', [{ metric: 'ally_hp_pct', op: 'lt', value: 99, subject: 'ranger' }]), slot('green_sickness', [])] }),
    ]);
    const ev = evs(party), ranger = unitOf(party, 'a'), healer = unitOf(party, 'b');
    const casts = (list, ab) => list.filter((e) => e.type === 'cast' && e.ability === ab);
    const mends = casts(ev, 'bind_wounds');
    if (!mends.length) problems.push('CONTROL: the Ranger never cast Bind Wounds');
    for (const c of mends) {
      if (!ev.some((e) => e.type === 'heal' && e.atMs === c.atMs && e.u === ranger && e.t === ranger && e.amount > 0)) { problems.push(`a Bind Wounds at ${c.atMs - T0} ms healed its caster for nothing (cast at full health)`); break; }
    }
    const wards = casts(ev, 'protective_ward');
    const warded = ev.filter((e) => e.type === 'shield' && e.u === healer && e.t === ranger && e.amount > 0);
    if (!wards.length || warded.length !== wards.length) problems.push(`${wards.length} Protective Wards landed ${warded.length} shields on the Ranger`);
    const marks = ev.filter((e) => e.type === 'status_on' && e.status === 'sickness');
    if (!casts(ev, 'green_sickness').length || !marks.length || marks.some((e) => e.stacks !== 1)) problems.push(`Pestilence left ${marks.length} marks, stacks ${canon([...new Set(marks.map((e) => e.stacks))])}`);
    const solo = both('solo', () => [memberIn(M, 'h', { role: 'healer', level: 8, bag: runes(),
      bar: [slot('greater_mend', [{ metric: 'ally_hp_pct', op: 'lt', value: 90, subject: 'self' }])] })], null);
    const se = evs(solo);
    const selfMends = casts(se, 'greater_mend');
    if (!selfMends.length || selfMends.some((e) => e.t !== e.u)) problems.push(`a Greater Mend aimed at yourself landed on ${canon(selfMends.map((e) => [e.u, e.t]))} (caster, target)`);
    return problems;
  },

  'WORLD-BOUND': async (M) => {
    const problems = [];
    const roles = ['melee_dps', 'ranger', 'mage', 'healer'];
    const out = runCut(M, () => roles.map((role, i) => memberIn(M, 'p' + i, { role, seat: i, partyRoles: roles, level: 40,
      bag: { cooked_shrimp: { loaded: 50, left: 50 } }, equipment: role === 'ranger' ? { ammo: 'bronze_arrows' } : {} })),
    1800000, Array.from({ length: 19 }, (_, i) => T0 + (i + 1) * 90000));
    const max = M.TUN.HUNT_TUNING.worldMaxBytes;
    let worst = 0;
    for (const o of out.outs) if (o.world) worst = Math.max(worst, Buffer.byteLength(o.world, 'utf8'));
    if (!(worst > 0)) problems.push('CONTROL: the party left no world');
    if (worst > max) problems.push(`a four-hero world reached ${worst} bytes, over the ${max} bound`);
    const w = M.WS.makeWorld({ ground: 'x', swing: 0, units: Array.from({ length: 400 }, (_, i) => ({ id: i + 1, side: 'mon', kind: 'rat', x: 1, y: 1 })) });
    if (!M.WS.validate(w).some((p) => /bound/.test(p))) problems.push('world-state did not refuse a world over the byte bound');
    return problems;
  },

  FENCE: async (M) => {
    const problems = [];
    const inp = { activeKind: 'combat', activeId: 'mill_cellar', huntOpen: true, monsters: M.MONSTERS, items: M.ITEMS, nowMs: T0 };
    if (M.AC.computeAccrual(inp).reason !== M.AC.SKIP.HUNT_OPEN) problems.push('the old path priced a hunter');
    if (M.AC.computeAccrual({ ...inp, huntOpen: false }).reason !== M.AC.SKIP.HUNT_REQUIRED) problems.push('a combat pointer with no hunt was priced');
    if (!M.IN.SAFE_SKIP_REASONS.includes('hunt_open')) problems.push('hunt_open is not classified SAFE');
    return problems;
  },

  'DEATHXP-RULE': async (M) => {
    const problems = [];
    const lv = M.AR.levelDeathLoss; const sk = M.AR.skillDeathLoss; const C = M.XP.charXpForLevel; const L = M.XP.charLevelFromXp;
    const S = (l) => M.XP.skillXpForLevel('melee', l);
    const f = M.HSD.DEATH_XP_LOSS;
    /* Tyler 2026-11-09: a flat share of the TOTAL Level XP; it can take a Level, never below Level 1. */
    const x = C(11) - 1;
    if (lv(x) !== Math.floor(x * f)) problems.push('a death does not cost DEATH_XP_LOSS of the TOTAL Level XP');
    if (!(lv(C(10)) > 0) || lv(C(10)) !== Math.floor(C(10) * f)) problems.push('a death at a Level floor costs nothing (the old never-de-level floor)');
    if (!(L(C(10) + 1 - lv(C(10) + 1)) < 10)) problems.push('a hero 1 XP into Level 10 does not drop a Level on a death');
    if (lv(0) !== 0 || lv(1) !== 0 || lv(C(2)) > C(2)) problems.push('a death takes a Level 1 hero below 0 XP');
    if (sk('melee', S(10)) !== 0 || sk('melee', S(10) + 1000) !== Math.floor(1000 * f)) problems.push('a skill does not lose DEATH_XP_LOSS of its progress');
    if (sk('melee', S(11) - 1) > S(11) - 1 - S(10)) problems.push('a skill loses a level');
    /* lane/level-costs (04 section 5 "Death"): past the crossover (Level 60 at DEATH_HOURS 7.5) a death costs DEATH_HOURS of the hours
       table's Level XP an hour at the hero's Level, the lesser of the two prices; a mode's smaller share scales the hours alike */
    const hx = (l) => Math.floor(M.HSD.DEATH_HOURS * M.AR.levelHourXp(l));
    for (const at of [200, 1000]) {
      if (!(hx(at) < Math.floor(C(at) * f))) problems.push('CONTROL: at Level ' + at + ' the hours (' + hx(at) + ') do not undercut the share');
      if (lv(C(at)) !== hx(at)) problems.push('a Level ' + at + ' death costs ' + lv(C(at)) + ', not DEATH_HOURS of its Level (' + hx(at) + ')');
    }
    if (lv(C(200) + 12345) !== hx(200)) problems.push('the hours are not read at the hero\'s own Level (200)');
    if (Math.abs(lv(C(200), f / 2) - Math.floor(hx(200) / 2)) > 1) problems.push('half the rule\'s strength does not halve the hours (' + lv(C(200), f / 2) + ')');
    return problems;
  },
};

// ═══════════════════════════════════════════════════════════════════════
// DATABASE ARMS (the real chain, PGlite, as hr_engine)
// ═══════════════════════════════════════════════════════════════════════
async function q(db, sql, params) { return (await db.query(sql, params)).rows; }
async function one(db, sql, params) { const r = await q(db, sql, params); return r[0] ? Object.values(r[0])[0] : undefined; }
const makeExec = (db) => async (text, params) => {
  await db.exec('set role hr_engine');
  try { return (await db.query(text, params)).rows; } finally { await db.exec('reset role'); }
};
const asUser = (db, uid) => db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [uid]);
const idem = () => crypto.randomUUID();
async function inTx(db, fn) {
  await db.query('begin');
  try { return await fn(); } finally { await db.query('rollback'); }
}

/* BETA's SECOND APPLY: byte-identical, and it never turns back on a switch an operator turned off (the EA wipe). Judged AS
   OF the file (PARTY-LEAVE-IDEM's move; lane/c-envelope-diff, 2026-10-30): re-applied over the WHOLE chain it would put its
   own SQL bodies back over a later file's (2027-02-11-settle-plan-cache-2.generated.sql restates the three premium helpers
   as plpgsql, their bodies verbatim), which is that file's to keep, not a defect of this one. So it boots the chain TO the
   file, carries over from `main` (the whole chain) every image body no LATER file authors (a DB mutant planted there rides
   with it), turns the switch off, and re-applies. */
const BETA_FILE = '2026-12-17-beta-premium.sql';
const BETA_SIGS = ['public.hr_premium_until(uuid,integer)', 'public.hr_premium_active(uuid,integer,timestamp with time zone)',
  'public.hr_premium_view(uuid,integer)', 'public.hr_stamina_of(uuid,integer,timestamp with time zone)'];
async function betaSecondApply(main) {
  const order = loadApplyOrder(ROOT).order;
  const later = order.slice(order.indexOf(BETA_FILE) + 1).map((f) => readFileSync(join(ROOT, 'supabase', 'migrations', f), 'utf8'));
  const authoredLater = (sig) => {
    const fn = sig.slice('public.'.length, sig.indexOf('('));
    const re = new RegExp('create\\s+or\\s+replace\\s+function\\s+(?:public\\.)?' + fn + '\\s*\\(|pg_get_functiondef\\(\\s*\'(?:public\\.)?' + fn + '\\(', 'i');
    return later.some((t) => re.test(t));
  };
  const { bootReplay } = await import('./schema-replay.mjs');
  const { db } = await bootReplay({ upTo: BETA_FILE });
  try {
    return await inTx(db, async () => {
      for (const sig of BETA_SIGS) {
        if (authoredLater(sig)) continue;
        await db.exec(String(await one(main, 'select pg_get_functiondef($1::regprocedure)', [sig])));
      }
      await db.query("update public.hr_flags set enabled = false where key = 'beta_premium'");
      const image = () => one(db, `select jsonb_build_object('defs', (select jsonb_object_agg(p.oid::regprocedure::text, md5(pg_get_functiondef(p.oid)) || ':' || coalesce(p.proacl::text, ''))
                                      from pg_proc p where p.oid in (select to_regprocedure(s) from unnest($1::text[]) s)),
                                   'flags', (select jsonb_object_agg(key, enabled) from public.hr_flags))`, [BETA_SIGS]);
      const before = await image();
      if (!before.defs || Object.keys(before.defs).length !== BETA_SIGS.length) return [`CONTROL: the replay to ${BETA_FILE} holds ${JSON.stringify(before.defs)}`];
      try { await db.exec(readFileSync(join(ROOT, 'supabase', 'migrations', BETA_FILE), 'utf8').replace(/\r\n/g, '\n')); }
      catch (e) { return [`the second apply RAISED: ${String(e.message).split('\n')[0]}`]; }
      const after = await image();
      const out = [];
      if (canon(after) !== canon(before)) out.push(`a second apply moved ${firstDiff(canon(before), canon(after))}`);
      if (!before.flags || before.flags.beta_premium !== false) out.push('CONTROL: the switch was not off before the second apply');
      return out;
    });
  } finally { await db.close?.(); }
}

/* The fixture ground's catalogue rows (the generator's own row builder). */
async function installGround(db, row = groundRow) {
  fixtureRow = row;
  const GEN = await import(pathToFileURL(join(ROOT, 'tools', 'gen-hunt-sessions.mjs')).href);
  const { rows, spawns } = GEN.groundRows({ h1_fixture: row() });
  /* every column the generator writes, ends_at_level too where the chain has it (2027-05-28: the fixture row's own, none), so the installed
     ground is the fixture's whole and never keeps the real Cellar's Level 5 exit under a fixture that has no such row (lane/d-first-day-path) */
  const ends = !!(await one(db, `select count(*)::int = 1 from information_schema.columns where table_schema = 'public' and table_name = 'hr_hunt_grounds' and column_name = 'ends_at_level'`));
  for (const g of rows) {
    await db.query(`insert into public.hr_hunt_grounds (hunt_id, ground_id, pockets, spawns, respawn_ms, seats, density_max${ends ? ', ends_at_level' : ''}) values ($1,$2,$3,$4,$5,$6,$7::int[]${ends ? ',$8' : ''})
                    on conflict (hunt_id) do update set ground_id = excluded.ground_id, pockets = excluded.pockets, spawns = excluded.spawns,
                      respawn_ms = excluded.respawn_ms, seats = excluded.seats, density_max = excluded.density_max${ends ? ', ends_at_level = excluded.ends_at_level' : ''}`,
                    [g.hunt, g.ground, g.pockets, g.spawns, g.respawn, g.seats, g.dmax, ...(ends ? [g.ends] : [])]);
    await db.query('delete from public.hr_hunt_ground_spawns where hunt_id = $1', [g.hunt]);
  }
  for (const s of spawns) await db.query('insert into public.hr_hunt_ground_spawns (hunt_id, monster_id, n) values ($1,$2,$3) on conflict do nothing', [s.hunt, s.monster, s.n]);
  /* THE FIXTURE GROUND IS THE HARNESS'S OWN (lane/scale-early-grounds; lane/retire-tier-chain): it takes the real Cellar's id, and the real
     Cellar is on the Danger scale (hr_danger_grounds, its store depth hr_store_grounds), so its scale rows leave this database with the
     real row it replaces: a fixture hunt freezes no stance and plays the fixture's own rows as written */
  for (const t of ['hr_store_grounds', 'hr_danger_grounds']) {
    if (await one(db, 'select to_regclass($1) is not null', ['public.' + t])) await db.query(`delete from public.${t} where hunt_id = any($1::text[])`, [rows.map((g) => g.hunt)]);
  }
}

/* the most XP one hr_apply call may credit a skill, under its c_max_xp_delta (12,000,000: 2026-10-27-core-bodies.sql) */
const XP_CALL_MAX = 10000000;
async function admin(db, uid, delta) {
  const v = await one(db, 'select version from public.player_state where user_id = $1 and slot = 0', [uid]);
  const [r] = await makeExec(db)('select public.hr_apply($1::uuid, 0, $2::bigint, $3::uuid, $4::text::jsonb) as r',
    [uid, v, idem(), JSON.stringify({ ...delta, journal: { kind: 'admin', intent: 's1_probe' } })]);
  if (!r || !r.r || r.r.ok !== true) throw new Error('admin apply refused: ' + JSON.stringify(r && r.r));
}

/* A probe character: created, its kit replaced by `inv`, skills / gold / options / premium set. */
async function character(db, M, uid, o) {
  await db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [uid]);
  if (CLOSED) await db.query(`insert into public.hr_access_allowlist (user_id, note) values ($1, 'hunt-sessions-settle --closed') on conflict (user_id) do nothing`, [uid]);
  await asUser(db, uid);
  const c = await one(db, 'select public.hr_create_character(0)');
  if (!c || c.created !== true) throw new Error('probe character refused: ' + JSON.stringify(c));
  /* an account's first hero starts not having chosen auto-spend (1360-talents-one-route.sql, 1946-talent-roads.sql), so a probe at Level 60 would
     hunt with no Talents: every probe here has it on. An arm that wants another answer sets it; `talentAsks` leaves it unasked. Read off the
     catalogue: a replay may end before the column, or before it became a yes or no */
  const auto = o.talentAsks ? null : await one(db, "select data_type from information_schema.columns where table_schema = 'public' and table_name = 'player_state' and column_name = 'talent_auto'");
  if (auto) await db.query(`update public.player_state set talent_auto = ${auto === 'boolean' ? 'true' : "'party'"} where user_id = $1 and slot = 0 and talent_auto is null`, [uid]);
  await db.query("update public.player_state set active_kind = 'idle', active_id = null where user_id = $1 and slot = 0", [uid]);
  if (!o.keepKit) await db.query('delete from public.player_inventory where user_id = $1 and slot = 0', [uid]);
  /* THE KIT'S BODY PIECE (1097-start-body.sql, the designer's NK-1) comes off too: every arm here models its own hero (a doomed Level 5, a
     Tamsin client, a setup), written when a new hero wore no armor. An arm that wants it passes keepBody; tests/start-kits.mjs holds it. */
  if (!o.keepBody && await one(db, "select to_regclass('public.hr_start_body') is not null")) {
    await db.query(`delete from public.player_equipment e using public.hr_start_body b
                     where e.user_id = $1 and e.slot = 0 and e.equip_slot = b.equip_slot and e.item_id = b.item_id`, [uid]);
    await db.query(`update public.player_state set hp = least(hp, (public.hr_vitals_of($1::uuid, 0)->>'max_hp')::int) where user_id = $1 and slot = 0`, [uid]);
  }
  for (const [item, qty] of Object.entries(o.inv || {})) {
    await db.query('insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, $2, $3) on conflict (user_id, slot, item_id) do update set qty = excluded.qty', [uid, item, qty]);
  }
  if (o.level) {
    /* skills at the Level, in calls of at most XP_CALL_MAX a skill: hr_apply refuses more in one call (c_max_xp_delta 12,000,000 a skill, xp_clamp),
       and on the Level clock (27 P-3) a skill past about 57 holds more than that */
    const want = Object.fromEntries(['melee', 'ranged', 'magic', 'defense'].map((k) => [k, M.XP.skillXpForLevel(k, o.level)]));
    while (Object.values(want).some((x) => x > 0)) {
      const part = Object.fromEntries(Object.entries(want).filter(([, x]) => x > 0).map(([k, x]) => [k, Math.min(x, XP_CALL_MAX)]));
      await admin(db, uid, { xp: part });
      for (const [k, x] of Object.entries(part)) want[k] -= x;
    }
    /* Level XP is credited only by the hunt settle (kills only): a fixture sets it directly. */
    await db.query('update public.player_state set level_xp = $2 where user_id = $1 and slot = 0', [uid, M.XP.charXpForLevel(o.level) + (o.levelXpOver || 0)]);
  }
  if (o.skillsXp) await admin(db, uid, { xp: o.skillsXp });
  if (o.gold != null) {
    /* GOLD IS THE ACCOUNT'S (2026-12-15-account-gold.sql): one purse; every probe here is its account's only hero. */
    await setGold((sql, p) => db.query(sql, p).then((r) => r.rows), uid, 0, o.gold);
  }
  if (o.hp) await db.query('update public.player_state set hp = $2 where user_id = $1 and slot = 0', [uid, o.hp]);
  if (o.options) {
    await asUser(db, uid);
    const r = await one(db, 'select public.hr_action_set_options(0, 0, $1::jsonb, $2::uuid)', [JSON.stringify(o.options), idem()]);
    if (!r || r.ok !== true) throw new Error('options refused: ' + JSON.stringify(r));
  }
  if (o.premium) await db.query(`select public.hr_premium_grant($1, 0, now() + interval '30 days', 's1 probe')`, [uid]);
  if (o.lastActivity) {
    /* `left`: a count an older hunt's start remembered (player_state.last_activity_left, 2027-04-24-bench-resume.sql). */
    await db.query('update public.player_state set last_activity_kind = $2, last_activity_id = $3, last_activity_left = $4 where user_id = $1 and slot = 0',
      [uid, o.lastActivity.kind, o.lastActivity.id, o.lastActivity.left ?? null]);
  }
  /* `bank`: the account's Storage, in place before the run below starts (its "Burn all" is counted at its start, 1080 §3). */
  for (const [item, qty] of Object.entries(o.bank || {})) {
    await db.query('insert into public.account_bank (user_id, item_id, qty) values ($1, $2, $3) on conflict (user_id, item_id) do update set qty = excluded.qty', [uid, item, qty]);
  }
  /* A town activity RUNNING when the hero presses Enter (the hearth's fuel run): the enter must stop it. `left`: the run's
     count ("Burn N", player_state.active_left); none = "Burn all", which the server counts at the start from the bag plus
     Storage (1080-job-busy-truth.sql §3, hr_work_run_count). */
  if (o.running) {
    await db.query('update public.player_state set active_kind = $2, active_id = $3, active_left = $4, active_since = now(), accrued_to = now() where user_id = $1 and slot = 0',
      [uid, o.running.kind, o.running.id, o.running.left ?? null]);
  }
}

/* A hunter: one character (or, with o.party, every character of a party) on mill_cellar `minutesAgo` minutes ago. `o.hunt` (with realGround) another
   real ground: the Cellar's hunt ends at Level 5 (hunt-grounds.js endsAtLevel, lane/d-first-day-path), so an arm whose hero is past it and
   whose subject is not that exit hunts a ground with none. `o.hunt` with a fixture row installs the fixture under that id: a bar or
   option change in mill_cellar plays at once (3022-cellar-bar-at-once.sql), so an arm that judges the horizon hunts HELD_HUNT. */
const HELD_HUNT = 'millrace_sewer';
async function hunter(db, M, o) {
  const HUNT = o.hunt || 'mill_cellar';
  if (o.realGround) fixtureRow = null;
  else {
    const row = o.row || (o.deadly ? deadlyRow : groundRow);
    await installGround(db, o.hunt ? () => ({ ...row(), hunt: HUNT }) : row);
  }
  await db.query('update public.hr_hunt_config set enabled = true where id');
  const who = o.party ? o.party : [o];
  for (let i = 0; i < who.length; i++) await character(db, M, UIDS[i], who[i]);
  let party = null;
  if (o.party) {
    /* THE FIRST INVITE MAKES THE PARTY (2026-10-28-party-flow.sql; hr_hunt_party_create is retired). */
    await asUser(db, UIDS[1]);
    const named = await one(db, 'select public.hr_character_name_set(0, $1, $2::uuid)', ['Settle Second', idem()]);
    if (!named || named.ok !== true) throw new Error('name refused: ' + JSON.stringify(named));
    await asUser(db, UIDS[0]);
    const inv = await one(db, 'select public.hr_hunt_party_invite(0, $1, $2::uuid)', ['Settle Second', idem()]);
    if (!inv || inv.ok !== true) throw new Error('party invite refused: ' + JSON.stringify(inv));
    party = await one(db, 'select public.hr_hunt_party_of($1::uuid, 0)', [UIDS[0]]);
    /* The ground is the leader's pick at Start (hr_hunt_party_start); these arms enter member by member, so the
       fixture binds it as the retired create did. */
    await db.query('update public.hunt_parties set hunt_id = $2 where id = $1', [party, HUNT]);
    /* A party is joined only by invite (1059-no-party-finder.sql): the rest are invited by account, and each accepts. */
    for (let i = 1; i < who.length; i++) {
      if (i > 1) {
        await asUser(db, UIDS[0]);
        const more = await one(db, 'select public.hr_hunt_party_invite_player(0, $1::uuid, 0, $2::uuid)', [UIDS[i], idem()]);
        if (!more || more.ok !== true) throw new Error('party invite refused: ' + JSON.stringify(more));
      }
      await asUser(db, UIDS[i]);
      const inviteId = await one(db, 'select id from public.hunt_party_invites where to_user = $1::uuid and to_slot = 0 and party_id = $2::uuid', [UIDS[i], party]);
      const j = await one(db, 'select public.hr_hunt_party_accept(0, $1::uuid, $2::uuid)', [inviteId, idem()]);
      if (!j || j.ok !== true) throw new Error('party accept refused: ' + JSON.stringify(j));
    }
  }
  /* A caller's town-only seeding (a setup is saved in town: 2026-11-15-preset-names.sql), before anyone enters. */
  if (typeof o.beforeEnter === 'function') await o.beforeEnter();
  const sids = [];
  for (let i = 0; i < who.length; i++) {
    await asUser(db, UIDS[i]);
    const e = await one(db, `select public.hr_hunt_enter(0, $3, $1::jsonb, 0, null, $2::uuid)`, [JSON.stringify(who[i].bag || []), idem(), HUNT]);
    if (!e || e.ok !== true) throw new Error('enter refused: ' + JSON.stringify(e));
    sids.push(e.session.id);
  }
  await db.query(`select set_config('request.jwt.claim.sub', '', true)`);
  /* Backdate: every session and the instance arrive at the same whole second, `minutesAgo` ago, or at `fromMs`
     (a pinned whole second in the past: BOTH-PATH-MIDNIGHT). */
  const t = o.fromMs != null ? `to_timestamp(${Math.floor(Number(o.fromMs) / 1000)}::double precision)`
    : `date_trunc('second', now() - make_interval(mins => ${Number(o.minutesAgo || (o.party && o.party[0].minutesAgo) || 10)}))`;
  for (const sid of sids) {
    await db.query(`update public.hunt_sessions set entered_at = ${t} - interval '1 minute', hunt_from = ${t}, settled_to = ${t},
                      next_swing_at = ${t} where id = $1`, [sid]);
  }
  const inst = await one(db, 'select instance_id from public.hunt_sessions where id = $1', [sids[0]]);
  await db.query(`update public.hunt_instances set settled_to = ${t}, next_swing_at = ${t} where id = $1`, [inst]);
  if (o.stamina != null) {
    await db.query(`update public.player_state set stamina_ms = $2, stamina_at = (select hunt_from from public.hunt_sessions where id = $3)
                     where user_id = $1 and slot = 0`, [UIDS[0], o.stamina, sids[0]]);
  }
  const from = Number(await one(db, `select floor(extract(epoch from settled_to) * 1000)::bigint from public.hunt_instances where id = $1`, [inst]));
  return { sid: sids[0], sids, inst, from, party };
}

/* Lock these kinds in the hero's bag: what a hunt brings home of them stays there (1970-supplies-home-to-storage.sql). */
/* the account's Storage with `free` spaces left, holding no kind of `but` (2580-hunt-loot-to-storage.sql: a hunt's loot goes there) */
const storageWith = (db, uid, free, but) => db.query(`insert into public.account_bank (user_id, item_id, qty)
  select $1::uuid, i.item_id, 1 from public.hr_items i where not (i.item_id = any ($3::text[])) order by i.item_id
   limit greatest(0, public.hr_storage_room_cap($1::uuid) - public.hr_storage_room_used($1::uuid) - $2::int)`, [uid, free, but]);
const keepHome = (db, uid, items) => db.query('insert into public.player_item_rules (user_id, slot, item_id, locked) select $1, 0, x, true from unnest($2::text[]) x on conflict (user_id, slot, item_id) do update set locked = true', [uid, items]);

/* ONE settle of the instance, ending at `toMs`, through hunt-settle.js's three pieces (tamper between). */
async function settleTo(db, M, toMs, o = {}) {
  /* A backlog longer than HUNT_SETTLE_SPAN_MS lands in slices, as successive fires do. */
  for (;;) {
    const r = await settleSlice(db, M, toMs, o);
    if (o.tamper || o.raw || r.skipped || r.res?.ok !== true || !(r.commit && r.out && r.out.settledTo < toMs && r.planTo < toMs)) return r;
  }
}
async function settleSlice(db, M, toMs, o) {
  if (o.clock) await o.clock(toMs);
  const exec = makeExec(db);
  const plan = await M.HS.readHuntSettle({ exec, user: o.user || UID, slot: 0, grounds: groundsOf(M), atMs: toMs }, 'tick');
  if (plan.answer) return { skipped: plan.answer.reason };
  /* Every slice is played whole: the engine's wall-clock cut (HUNT_RUN_CUT_MS) would leave the last one short on a slow
     machine, and the same hunt would read as two (live-events LE-FINDSDB, 2026-12-25). */
  const p = await M.HS.proposeHuntSettle(plan, plan.toMs, 0, undefined, undefined, undefined, Infinity);
  if (!p.out.accrued) return { skipped: p.out.reason };
  if (o.tamper) o.tamper(p.commit, p.out);
  const res = await M.HS.commitHuntSettle(exec, { ...p.commit, project: null });
  if (o.tamper || o.raw) return { res, out: p.out, commit: p.commit };
  if (!res || res.ok !== true) throw new Error(`settle to ${new Date(toMs).toISOString()} refused: ${JSON.stringify(res).slice(0, 500)}`);
  return { res, out: p.out, commit: p.commit, planTo: plan.toMs };
}
/* Settle `cuts(from)` in order; stop when the hunt is over. */
async function run(db, M, from, cuts, o) {
  for (const t of cuts(from)) {
    const r = await settleTo(db, M, t, o);
    if (r.skipped === 'no_hunt') break;
  }
}

async function snapshot(db, sid, uid = UID) {
  return one(db, `
    select jsonb_build_object(
      'gold', coalesce((select w.gold from public.account_wallet w where w.user_id = $1), 0), 'hp', ps.hp, 'level_xp', ps.level_xp,
      'active', ps.active_kind || ':' || coalesce(ps.active_id, ''), 'stamina', ps.stamina_ms, 'stamina_at', ps.stamina_at,
      'skills', (select jsonb_object_agg(skill_id, jsonb_build_array(xp, xp_frac)) from public.player_skills where user_id = $1 and slot = 0),
      'inv', (select jsonb_object_agg(item_id, qty) from public.player_inventory where user_id = $1 and slot = 0),
      'stats', (select jsonb_object_agg(kind || ':' || key || ':' || period_key, value) from public.player_progress
                 where user_id = $1 and slot = 0 and kind <> 'daily'),
      'session', (select jsonb_build_object('swing', swing_index, 'next', next_swing_at, 'settled_to', settled_to,
                    'unit', unit_id, 'ended_at', ended_at, 'end_reason', end_reason)
                    from public.hunt_sessions h where h.id = $2),
      'instance', (select jsonb_build_object('world_swing', i.world_swing, 'world', md5(coalesce(i.world, '')), 'settled_to', i.settled_to)
                     from public.hunt_sessions h join public.hunt_instances i on i.id = h.instance_id where h.id = $2),
      'bag', (select jsonb_object_agg(item_id, jsonb_build_array(qty_loaded, qty_left)) from public.hunt_bag where session_id = $2),
      'tally', (select to_jsonb(t) - 'updated_at' - 'ledger_hwm' - 'raw_xp' from public.hunt_session_tally t where session_id = $2),
      'ledger', (select jsonb_object_agg(intent, s) from (select l.intent, jsonb_build_array(sum(coalesce(l.gold, 0)), sum(coalesce(l.qty, 0))) s
                   from public.player_ledger l where l.session_id = $2 and l.kind = 'hunt' group by l.intent) x),
      'deaths', (select jsonb_agg(jsonb_build_array(meta->>'monster', meta->>'deaths_today', meta->>'food_in_bag') order by id)
                   from public.player_ledger where session_id = $2 and kind = 'combat' and intent = 'death'),
      'events', (select jsonb_agg(jsonb_build_array(type, at, data) order by at, type, data::text)
                   from public.hunt_session_events where session_id = $2 and type in ('death', 'slot_dry', 'ended')),
      'death_xp', (select jsonb_object_agg(k, v) from (select x.key k, sum((x.value #>> '{}')::bigint) v
                     from public.player_ledger l, jsonb_each(l.meta->'xp') x
                    where l.session_id = $2 and l.kind = 'hunt' and l.intent = 'death_xp' group by 1) d))
      from public.player_state ps where ps.user_id = $1 and ps.slot = 0`, [uid, sid]);
}

/* ONE hunter, TWO timelines: run cutsA, snapshot, roll back to the savepoint, run cutsB, snapshot. */
async function compareRuns(db, M, fixture, cutsA, cutsB) {
  return inTx(db, async () => {
    const h = await hunter(db, M, fixture);
    const go = async (cuts) => { await run(db, M, h.from, cuts); return Promise.all(h.sids.map((sid, i) => snapshot(db, sid, UIDS[i]))); };
    await db.query('savepoint s1_runs');
    const a = await go(cutsA);
    await db.query('rollback to savepoint s1_runs');
    const b = await go((f) => cutsB(f, a));
    return { a, b, h };
  });
}
const SPAN_MS = 20 * 60000;
const ticksOf = (stepMs, spanMs) => (from) => Array.from({ length: Math.ceil(spanMs / stepMs) }, (_, i) => Math.min(from + (i + 1) * stepMs, from + spanMs));
/* ATTENDED = a player's irregular instants, two of them around each death the tick run `a` saw. */
const attendedCuts = (from, a) => {
  const deaths = ((a[0] && a[0].events) || []).filter((e) => e[0] === 'death').map((e) => Date.parse(e[1]));
  const cuts = [from + 7001, from + 33333];
  for (const t of deaths) cuts.push(t - 1500, t + 1500);
  cuts.push(from + SPAN_MS);
  return [...new Set(cuts)].filter((t) => t > from && t <= from + SPAN_MS).sort((x, y) => x - y);
};
const STRONG = { minutesAgo: 25, level: 25, inv: { cooked_shrimp: 30 }, bag: [{ item: 'cooked_shrimp', qty: 25 }], gold: 100000 };
/* THE TALENTS (1946-talent-roads.sql): the rules and rows of the tree under test, a build as the server's row holds it, and the probe's own row */
const roadsMods = async (M) => {
  const imp = (p) => import(pathToFileURL(join(M.root, p)).href + sourceQuery(M.root));
  return { R: await imp('src/core/roads.js'), D: await imp('src/data/roads.js') };
};
const rowOf = (b) => ({ steps: b.steps, picks: b.picks, both: b.both, bonus: b.bonus });
const learnedOf = (db) => one(db, "select jsonb_build_object('weapons', weapons, 'hearth', hearth) from public.hero_talents where user_id = $1 and slot = 0", [UID]);
/* THE TALENTS' GROUND (TALENTS-LIT, BOTH-PATH-TALENTS, TALENTS-IN-HUNT): a real ground on the Danger scale, where every step of an amount plays */
const TALENT_GROUND = 'meadowbrook_thicket';
const WEAK = { minutesAgo: 25, inv: {}, bag: [], gold: 0, hp: 20, options: { on_empty: 'end' },
  level: 10 };
/* A Level-5 hero part-way into its Level and skills, on the ghoul ground: it dies, and the death has a price. */
/* (Balanced, the default until 1621-party-styles-role-defaults.generated.sql: a tank's own default is Defensive now, on which this hero
   lives, and a lever that puts it on Defensive would change nothing; no Talents learned, for the same reason: 1946-talent-roads.sql) */
const DOOMED = { ...WEAK, deadly: true, level: 5, talentAsks: true, levelXpOver: 800, skillsXp: { melee: 400, defense: 400 }, options: { ...WEAK.options, stance: 'balanced' } };
/* THE TOWN JOB A HUNT GOES BACK TO (1079-one-town-work-cut.sql): the gathering nodes and the bench are cut, a trade job keeps its
   hero idle (and out of every hunt door, 1080), so the one run a hero can be ON at Enter is the Great Hearth's fuel run. `hearth(o, n)`:
   the fixture `o` burning Pithwood, a run of `n` with the `n` it burns in the bag, so its resume has its count and its fuel. */
const HEARTH = 'artisan:fuel_pithwood';
const hearth = (o, n = 6) => ({ ...o, inv: { ...(o.inv || {}), pithwood: n }, running: { kind: 'artisan', id: 'fuel_pithwood', left: n } });

/* A LEAVE LANDS IN ABOUT 5 S, AND ONLY THE HERO WHO LEFT GOES HOME (lane/leave-one-hero, 2026-12-08: Tyler "a leave lands in about 5 s,
   like Huntera", replacing the 34 s live horizon; the work-discovery lane: one hero's Leave to cook or go Home sent its whole party home).
   On a pinned server clock, through the real verb (hr_hunt_leave) and the real settle, ONE PATH AN ARM:
     viewed  the browser's own asks: a save every 10 s and, after a press, the closing asks src/session/hunt-leave.js closeInMs makes;
     closed  the world tick's fires every 10 s, a save at each while a leave is pending (hr_hunt_roster's due rule), else at the 90 s flush.
   (1) A PARTY OF FOUR UNDER ALL COME HOME (its leader's line unsaid: 1111-party-home-together.sql): seat 2 presses Leave, then the leader,
       then seat 1, then seat 3. Each ends `left` at its own close and the rest hunt on (no `party_member_left`, seat 3 out-kills seat 2);
       when the last one leaves the instance stands empty, its world cleared.
   (2) THE CLOSE: every press's leave_at is on the instance's swing grid 4 to 6 s past it (the ruling's 4 s + the
       swing), and the hunt ends there: 5 s +- 2 after the press (viewed, the ask that closed it too), never at the live horizon (~34 s).
   (3) NO DODGE INSIDE THE WINDOW: a doomed hero presses Leave 3 s before its death and still dies at it (the same death row, instant and
       end as with no Leave); CONTROL: pressed 20 s before, it walks out alive at its close, so the window is the short one. */
async function leaveArm(db, M, path) {
  const problems = [];
  const say = (p) => problems.push(`${path}: ${p}`);
  const HL = await import(pathToFileURL(join(ROOT, 'src', 'session', 'hunt-leave.js')).href);
  const BASE = Date.UTC(2026, 9, 15, 12, 0, 0);
  const tick = M.C.COMBAT_BALANCE.tickMs;
  /* the exit window the ruling sets (Tyler 2026-12-08: a leave lands in about 5 s): 4 s past the press, to the next swing; the server's one
     close (1191-leave-one-hero.sql hr_hunt_close_at) is its only home, and the spelt check below pins it there */
  const exit = 4000;
  const pinNow = (ms) => db.query(`select set_config('hr.test_now', $1, true)`, [new Date(ms).toISOString()]);
  const ms = (v) => (v == null ? null : Date.parse(v));
  const rowOf = (sid) => one(db, `select jsonb_build_object('leave_at', leave_at, 'ended_at', ended_at, 'end_reason', end_reason)
                                    from public.hunt_sessions where id = $1`, [sid]);
  /* THE DATA IS THE SERVER'S NUMBER: the one close spells the exit window and the swing as hunt-tuning.js and combat.js hold them */
  const close = readFileSync(join(ROOT, 'supabase', 'migrations', '1191-leave-one-hero.sql'), 'utf8');
  const spelt = /make_interval\(secs => \((\d+) \/ 1000\.0\)\s*\* ceil\(greatest\(0, extract\(epoch from now\(\) \+ make_interval\(secs => (\d+) \/ 1000\.0\)/.exec(close);
  if (!spelt || Number(spelt[1]) !== tick || Number(spelt[2]) !== exit) say(`hr_hunt_close_at spells the swing ${spelt && spelt[1]} and the exit ${spelt && spelt[2]}, the data ${tick} and ${exit}`);
  const press = async (uid, at) => {
    await pinNow(at);
    await db.query('delete from public.hr_rate_counters where user_id = $1', [uid]);
    await asUser(db, uid);
    try { return await one(db, 'select public.hr_hunt_leave(0, $1::uuid)', [idem()]); } finally { await db.query("select set_config('request.jwt.claim.sub', '', true)"); }
  };
  /* settle the instance at `t` through the first hero of `users` still hunting; null when nobody is */
  const settleAt = async (t, users) => {
    for (const u of users) {
      if (await one(db, 'select count(*)::int from public.hunt_sessions where user_id = $1 and slot = 0 and ended_at is null', [u])) {
        return settleTo(db, M, t, { clock: pinNow, user: u });
      }
    }
    return null;
  };
  /* THE PATH: fires every 10 s from the hunt's start to `endMs`, each press at its instant (before a fire at the same one) */
  const drive = async (from, users, presses, endMs) => {
    const out = { leaveAt: {}, closedAt: {}, answer: {} };
    const ev = [];
    for (let t = from + 10000; t <= endMs; t += 10000) ev.push({ t, kind: 'fire' });
    for (const p of presses) ev.push({ t: p.at, kind: 'press', p });
    const order = () => ev.sort((a, b) => a.t - b.t || (a.kind === 'press' ? -1 : b.kind === 'press' ? 1 : 0));
    order();
    let saved = from;
    const pending = () => presses.some((p) => out.leaveAt[p.sid] != null && out.closedAt[p.sid] == null);
    while (ev.length) {
      const e = ev.shift();
      if (e.kind === 'press') {
        out.answer[e.p.sid] = await press(e.p.uid, e.t);
        const L = ms((await rowOf(e.p.sid)).leave_at);
        out.leaveAt[e.p.sid] = L;
        if (path === 'viewed' && L !== null) {
          for (let now = e.t, d = HL.closeInMs(L, now); d !== null; now += d, d = HL.closeInMs(L, now)) ev.push({ t: now + d, kind: 'ask' });
          order();
        }
        continue;
      }
      if (path === 'closed' && !pending() && e.t - saved < 90000) continue;
      if (path === 'viewed' && e.kind === 'ask' && !pending()) continue;
      if (!(await settleAt(e.t, users))) break;
      saved = e.t;
      for (const p of presses) if (out.leaveAt[p.sid] != null && out.closedAt[p.sid] == null && (await rowOf(p.sid)).ended_at) out.closedAt[p.sid] = e.t;
    }
    return out;
  };
  /* (2) one press's close, as the hunt bar and the server see it */
  const landed = (what, p, out, row) => {
    const L = out.leaveAt[p.sid];
    if (!out.answer[p.sid] || out.answer[p.sid].ok !== true || out.answer[p.sid].pending !== true) { say(`${what}: the Leave answered ${JSON.stringify(out.answer[p.sid])}`); return; }
    if (!(L - p.at >= exit && L - p.at < exit + tick) || (L - BASE) % tick !== 0) say(`${what}: leave_at is ${L - p.at} ms past the press (want ${exit} to ${exit + tick}, on the swing grid)`);
    const end = ms(row.ended_at);
    if (row.end_reason !== 'left' || end !== L) say(`${what}: the hunt ended ${row.end_reason} ${end === null ? 'never' : end - p.at + ' ms after the press'}, not left at its leave_at`);
    else if (!(end - p.at >= 3000 && end - p.at <= 7000)) say(`${what}: the leave landed ${end - p.at} ms after the press, not 5 s +- 2`);
    if (path === 'viewed' && !(out.closedAt[p.sid] - p.at <= 7000)) say(`${what}: the browser's ask that closed it came ${out.closedAt[p.sid] - p.at} ms after the press, not within 7 s`);
  };

  /* (1) + (2): A PARTY OF FOUR, ITS LEADER'S LINE UNSAID (All come home) */
  await inTx(db, async () => {
    await pinNow(BASE);
    const h = await hunter(db, M, { party: [{ ...STRONG }, { ...STRONG }, { ...STRONG }, { ...STRONG }], fromMs: BASE });
    if (await one(db, 'select public.hr_party_leave_together_of($1::uuid, 0, $2::uuid)', [UIDS[0], h.party]) !== true) { say('CONTROL: the unsaid leader\'s line does not read All come home'); return; }
    const presses = [[2, 75300], [0, 200700], [1, 400100], [3, 500900]].map(([i, dt]) => ({ i, uid: UIDS[i], sid: h.sids[i], at: BASE + dt }));
    const out = await drive(BASE, [UIDS[3], UIDS[1], UIDS[0], UIDS[2]], presses, BASE + 600000);
    const rows = await Promise.all(h.sids.map(rowOf));
    const snaps = await Promise.all(h.sids.map((sid, i) => snapshot(db, sid, UIDS[i])));
    for (const p of presses) landed(`seat ${p.i}'s Leave`, p, out, rows[p.i]);
    const sent = rows.map((r, i) => i + ':' + r.end_reason).filter((x) => /party_member/.test(x));
    if (sent.length) say(`one hero's Leave sent the party home: ${sent.join(', ')} (want each seat left at its own close)`);
    if (!(snaps[3].tally && snaps[2].tally && snaps[3].tally.kills > snaps[2].tally.kills)) say(`seat 3 killed ${snaps[3].tally && snaps[3].tally.kills}, seat 2 ${snaps[2].tally && snaps[2].tally.kills}: the rest did not hunt on`);
    const inst = await one(db, `select jsonb_build_object('open', (select count(*)::int from public.hunt_sessions where instance_id = $1 and ended_at is null), 'world', world is not null)
                                  from public.hunt_instances where id = $1`, [h.inst]);
    if (!inst || inst.open !== 0 || inst.world !== false) say(`after the last Leave the instance holds ${JSON.stringify(inst)}, want no hunt open and no world`);
  });

  /* (3) A DOOMED HERO (on skeletons: its death some 25 s and more in) */
  await inTx(db, async () => {
    await db.query(`select setval('public.hr_test_uuid_seq', $1::bigint, false)`, [4000]);
    await pinNow(BASE);
    const h = await hunter(db, M, { ...DOOMED, deadly: false, row: rowWith('skeleton', { start: [[2, 3]] }), hp: null, fromMs: BASE });
    const same = (s) => JSON.stringify([s.events, s.deaths, s.death_xp, s.level_xp, s.session.end_reason, s.session.ended_at]);
    const play = async (at) => {
      await db.query('savepoint leave_dodge');
      try {
        const p = at === null ? [] : [{ uid: UIDS[0], sid: h.sid, at }];
        const out = await drive(BASE, [UIDS[0]], p, BASE + SPAN_MS);
        return { s: await snapshot(db, h.sid, UIDS[0]), row: await rowOf(h.sid), out, p: p[0] };
      } finally { await db.query('rollback to savepoint leave_dodge'); }
    };
    const control = await play(null);
    const D = Date.parse((((control.s.events || []).find((e) => e[0] === 'death')) || [])[1]);
    if (control.s.session.end_reason !== 'died' || !(D - BASE > 24000)) { say(`CONTROL: the doomed hero ended ${control.s.session.end_reason}, its death ${D - BASE} ms in (the arm presses 20 s before it)`); return; }
    const inside = await play(D - 3000);
    if (!inside.out.answer[h.sid] || inside.out.answer[h.sid].ok !== true || !(inside.out.leaveAt[h.sid] > D)) say(`CONTROL: the Leave 3 s before the death answered ${JSON.stringify(inside.out.answer[h.sid])}, leave_at ${inside.out.leaveAt[h.sid] - D} ms past the death`);
    if (same(inside.s) !== same(control.s)) say(`a Leave pressed 3 s before the death dodged or moved it: ${firstDiff(same(control.s), same(inside.s))}`);
    const early = await play(D - 20000);
    if ((early.s.deaths || []).length || early.s.session.end_reason !== 'left') say(`a Leave pressed 20 s before the death ended ${early.s.session.end_reason} with ${(early.s.deaths || []).length} death(s): the exit window is not the short one`);
    else landed('the Leave 20 s before the death', early.p, early.out, early.row);
  });
  return problems;
}

const DB_ARMS = {
  'TICK-1': async (db, M) => {
    const odd = (from) => [from + 61234, from + 61235, from + 200001, from + 333333, from + SPAN_MS];
    const { a, b } = await compareRuns(db, M, STRONG, ticksOf(90000, SPAN_MS), odd);
    const problems = [];
    if (canon(a) !== canon(b)) problems.push(`N tick windows and odd cuts wrote different rows ${firstDiff(canon(a), canon(b))}`);
    if (!(a[0].tally && a[0].tally.kills > 3)) problems.push(`CONTROL: the strong hero killed ${a[0].tally && a[0].tally.kills}`);
    if (!(a[0].instance && a[0].instance.world_swing > 0)) problems.push('CONTROL: the instance world never stepped');
    return problems;
  },
  'BOTH-PATH': async (db, M) => {
    const problems = [];
    /* AWAY = the tick's 90 s windows; ATTENDED = a player's irregular instants, two of them around the death. */
    const { a, b } = await compareRuns(db, M, DOOMED, ticksOf(90000, SPAN_MS), attendedCuts);
    if (!((a[0].deaths || []).length === 1)) problems.push(`CONTROL: the weak hero did not die exactly once (${JSON.stringify(a[0].deaths)})`);
    if (a[0].session.end_reason !== 'died') problems.push(`the death ended the hunt ${a[0].session.end_reason}, not died`);
    /* The death row carries the engine's instant (the settle's death hint), inside the swing it happened in:
       strictly before the boundary the hunt ended at, never clamped onto a window edge. */
    const deathAt = ((a[0].events || []).find((e) => e[0] === 'death') || [])[1];
    if (!(Date.parse(deathAt) < Date.parse(a[0].session.ended_at))) problems.push(`the death row sits at ${deathAt}, not before the end ${a[0].session.ended_at}`);
    if (canon(a) !== canon(b)) problems.push(`a hunt settled at a player's instants wrote different rows from the tick's ${firstDiff(canon(a), canon(b))}`);
    return problems;
  },
  /* BOTH-PATH WITH A FALL-BACK SAVE (lane/signatures-batch-4, 15 #40 Hearth Mason's Cloak, src/core/hunt/fall-save.js; CLAUDE.md section 4:
     a rule that touches a death ships both doors). With the Signatures lit, the doomed hero wears the Cloak, handed by the server's own
     read (`worn_signature`): its first would-be death is saved at 1 HP, once an hour on its clock, so it dies later than the plain doomed
     hero, exactly once, and the tick's 90 s windows and a player's instants round that death write the same rows. The plain hero wears
     the same piece with the Signatures dark (its stats, no save): since lane/engine-movement the doomed hero meets the corridor's ghoul,
     on its way, at once, and bare it died at 3.7 s while the piece's own armour alone held the Cloak's hero to 13.7 s, so "later than
     the bare hero" passed with no save at all. */
  'BOTH-PATH-SAVE': async (db, M) => {
    const problems = [];
    const wearOf = (sig) => async () => {
      await db.query('update public.hr_flags set enabled = (key = \'trait_pieces\' or $1) where key = any (array[\'trait_pieces\', \'signatures\'])', [sig]);
      const cape = await one(db, "select min(item_id) from public.hr_item_slots where equip_slot = 'cape'");
      await db.query(`insert into public.player_equipment (user_id, slot, equip_slot, item_id) values ($1, 0, 'cape', $2)
                      on conflict (user_id, slot, equip_slot) do update set item_id = excluded.item_id`, [UIDS[0], cape]);
      await db.query(`insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, signature, hunt_id, step, depth, instance_id, kill_unit, at_ms,
                        worn_slot, worn_equip_slot, worn_at) values ($1, 0, $2, 'cape', 60, 'signature', 'hearth_masons_cloak', 'muster_barrows', 600, 3, gen_random_uuid(), 1, 1, 0, 'cape', now())`,
        [UIDS[0], cape]);
    };
    const deathOf = (s) => Date.parse((((s && s.events) || []).find((e) => e[0] === 'death') || [])[1]);
    const plain = await compareRuns(db, M, { ...DOOMED, beforeEnter: wearOf(false) }, ticksOf(90000, SPAN_MS), attendedCuts);
    await rewindDice(db);
    const { a, b, h } = await compareRuns(db, M, { ...DOOMED, beforeEnter: wearOf(true) }, ticksOf(90000, SPAN_MS), attendedCuts);
    const read = (a[0] && a[0].read) || null;
    void read; void h;
    if (!((a[0].deaths || []).length === 1)) problems.push(`CONTROL: the Cloak's doomed hero did not die exactly once (${JSON.stringify(a[0].deaths)})`);
    const p = deathOf(plain.a[0]) - plain.h.from, s = deathOf(a[0]) - h.from;
    if (!(p > 0)) problems.push(`CONTROL: the plain doomed hero never died (${p})`);
    else if (!(s > p)) problems.push(`the Cloak's hero died ${s} ms in, the plain one ${p} ms in: no save (want a later death)`);
    if (canon(a) !== canon(b)) problems.push(`a saved hunt settled at a player's instants wrote different rows from the tick's ${firstDiff(canon(a), canon(b))}`);
    return problems;
  },
  /* BOTH-PATH ACROSS UTC MIDNIGHT (run 41149723847). The server clock is pinned, so the arm never reads the wall clock
     and each settle runs at its cut's instant, as in production. A hero with two deaths already that day dies at
     23:59:40. The browser closed: the tick window holding the death closes after midnight. The hunt viewed: the
     player's instant 1.5 s after it is still the old day. Both paths file the death under its own day and write the
     same rows. A probe finds where in the hunt the death falls (the seed's, rewound per hunter). */
  'BOTH-PATH-MIDNIGHT': async (db, M) => {
    const MIDNIGHT = Date.UTC(2026, 9, 31);
    const OLD_DAY = '2026-10-30';
    const NEW_DAY = '2026-10-31';
    /* pinDice's now() reads this setting; it ends with the arm's transaction. */
    const pinNow = (ms) => db.query(`select set_config('hr.test_now', $1, true)`, [new Date(ms).toISOString()]);
    const onClock = { clock: pinNow };
    const tick = ticksOf(90000, SPAN_MS);
    const deathOf = (s) => Date.parse((((s && s.events) || []).find((e) => e[0] === 'death') || [])[1]);
    const probe = await inTx(db, async () => {
      const from = MIDNIGHT - 3600000;
      await pinNow(from);
      const p = await hunter(db, M, { ...DOOMED, fromMs: from });
      await run(db, M, p.from, tick, onClock);
      return deathOf(await snapshot(db, p.sid, UIDS[0])) - p.from;
    });
    if (!(probe > 0)) return [`CONTROL: the probe hero did not die (${probe})`];
    await rewindDice(db);
    const { a, b, closes, viewedCloses, died } = await inTx(db, async () => {
      const fromMs = Math.ceil((MIDNIGHT - 20000 - probe) / 1000) * 1000;
      await pinNow(fromMs);
      const h = await hunter(db, M, { ...DOOMED, fromMs });
      await db.query(`insert into public.player_progress (user_id, slot, kind, key, period_key, value)
        values ($1, 0, 'stat', 'deaths', '', 5), ($1, 0, 'stat', 'deaths', $2, 2)`, [UIDS[0], OLD_DAY]);
      const go = async (cuts) => { await run(db, M, h.from, cuts, onClock); return snapshot(db, h.sid, UIDS[0]); };
      /* THE BROWSER CLOSED: no tick between the death and midnight, so its window closes in the new day. */
      const dead = h.from + probe;
      const closedCuts = (f) => tick(f).filter((t) => t < dead || t > MIDNIGHT);
      await db.query('savepoint midnight_runs');
      const x = await go(closedCuts);
      await db.query('rollback to savepoint midnight_runs');
      await pinNow(h.from);
      /* THE HUNT VIEWED: a player's instants, the one after the death still in the old day. */
      const viewedCuts = (f) => attendedCuts(f, [x]);
      const y = await go(viewedCuts);
      const at = deathOf(x);
      return { a: x, b: y, died: at,
        closes: closedCuts(h.from).find((t) => t >= at), viewedCloses: viewedCuts(h.from).find((t) => t > at) };
    });
    if (new Date(died).toISOString().slice(0, 19) !== '2026-10-30T23:59:40') return [`CONTROL: the death is not pinned at 23:59:40: ${new Date(died).toISOString()}`];
    if (!(closes > MIDNIGHT && viewedCloses < MIDNIGHT)) return [`CONTROL: no straddle: the tick window closes ${new Date(closes).toISOString()}, the player's ${new Date(viewedCloses).toISOString()}`];
    const problems = [];
    for (const [door, s] of [['the browser closed', a], ['the hunt viewed', b]]) {
      if ((s.deaths || []).length !== 1 || s.session.end_reason !== 'died') problems.push(`CONTROL (${door}): the hero did not die once (${s.session.end_reason})`);
      const rows = s.stats || {};
      if (rows[`stat:deaths:${OLD_DAY}`] !== 3) problems.push(`${door}: the death's day ${OLD_DAY} reads ${rows[`stat:deaths:${OLD_DAY}`]}, not 2 + 1`);
      if (`stat:deaths:${NEW_DAY}` in rows) problems.push(`${door}: the death at 23:59:40 was filed under the new day ${NEW_DAY}`);
      /* stats.deaths and deathLog: the lifetime row and the day row move by the same one. */
      if (rows['stat:deaths:'] !== 6) problems.push(`${door}: the lifetime row reads ${rows['stat:deaths:']}, not 5 + 1, beside a day row of ${rows[`stat:deaths:${OLD_DAY}`]}`);
      /* The settle can only read the day it runs in, so the row states no day's count at all. */
      if (s.deaths && s.deaths[0] && s.deaths[0][1] !== '0') problems.push(`${door}: the death row states a day's count (${s.deaths[0][1]})`);
    }
    if (canon(a) !== canon(b)) problems.push(`across midnight a player's instants wrote different rows from the tick's ${firstDiff(canon(a), canon(b))}`);
    return problems;
  },
  'DEATHXP-SKILL': async (db, M) => {
    const problems = [];
    const start = M.XP.skillXpForLevel('ranged', 10) + 1000;
    const want = M.AR.skillDeathLoss('ranged', start);
    if (!(want > 0)) return [`CONTROL: a death at Ranged 10 + 1000 XP would cost ${want}`];
    /* the fixture's Level seeds every combat skill at that Level (character), and skillsXp is credited on top */
    const HELD = { ...DOOMED, skillsXp: { ...DOOMED.skillsXp, ranged: start - M.XP.skillXpForLevel('ranged', DOOMED.level) } };
    const { a, b } = await compareRuns(db, M, HELD, ticksOf(90000, SPAN_MS), attendedCuts);
    for (const [door, s] of [['the browser closed', a[0]], ['the hunt viewed', b[0]]]) {
      if ((s.deaths || []).length !== 1) { problems.push(`CONTROL (${door}): the hero died ${(s.deaths || []).length} time(s)`); continue; }
      const price = s.death_xp || {};
      if (Number(price.ranged) !== want) problems.push(`${door}: the death cost Ranged ${price.ranged}, not ${want} (DEATH_XP_LOSS of its progress)`);
      const bank = s.skills && s.skills.ranged ? Number(s.skills.ranged[0]) : null;
      if (bank !== start - want) problems.push(`${door}: Ranged banks ${bank} after the death, not ${start} - ${want}`);
    }
    return problems;
  },
  /* A DEATH CAN TAKE A LEVEL (Tyler 2026-11-09; 2027-03-25-death-share.sql): a hero 1 XP into Level 5 dies, with the browser
     closed (the tick's windows) and the hunt viewed (a player's irregular instants). Each door debits the share of the TOTAL
     Level XP, crossing under the Level; the death event names the Level it took the hero from and to, and the death log the
     popup reads projects the same pair. */
  'DEATHXP-LEVEL': async (db, M) => inTx(db, async () => {
    const problems = [];
    const h = await hunter(db, M, { ...DOOMED, levelXpOver: 1 });
    const door = async (cuts) => {
      await run(db, M, h.from, cuts);
      const s = await snapshot(db, h.sid, UIDS[0]);
      s.death_log = await one(db, 'select public.hr_death_log_view($1::uuid, 0)', [UIDS[0]]);
      return s;
    };
    await db.query('savepoint death_level');
    const a = await door(ticksOf(90000, SPAN_MS));
    await db.query('rollback to savepoint death_level');
    const b = await door((f) => attendedCuts(f, [a]));
    const L = M.XP.charLevelFromXp;
    let crossed = 0;
    for (const [door, s] of [['the browser closed', a], ['the hunt viewed', b]]) {
      const death = (s.events || []).filter((e) => e[0] === 'death');
      if (death.length !== 1) { problems.push(`CONTROL (${door}): the hero died ${death.length} time(s)`); continue; }
      const price = Number((s.death_xp || {}).level || 0), now = Number(s.level_xp), before = now + price;
      const d = death[0][2] || {};
      if (!(price > 0) || price !== Math.floor(before * M.HSD.DEATH_XP_LOSS)) problems.push(`${door}: the death cost ${price} Level XP of ${before}, not DEATH_XP_LOSS of the total`);
      if (d.level_from !== L(before) || d.level_to !== L(now)) problems.push(`${door}: the death event names Level ${d.level_from} to ${d.level_to}, the bank says ${L(before)} to ${L(now)}`);
      if (now < 0) problems.push(`${door}: the death left ${now} Level XP`);
      if (L(now) < L(before)) crossed++;
      const log = (s.death_log || [])[0] || {};
      if (log.level_from !== d.level_from || log.level_to !== d.level_to) problems.push(`${door}: the death log reads Level ${log.level_from} to ${log.level_to}, the event ${d.level_from} to ${d.level_to}`);
    }
    if (crossed !== 2) problems.push(`CONTROL: the death crossed a Level in ${crossed} of 2 doors (the fixture must start 1 XP into its Level and die before it climbs)`);
    return problems;
  }),
  /* A BLESSED DEATH, BOTH DOORS (lane/level-costs, 2026-11-22: ONE Blessing replaces the three tiers; 02 package 6, "one price
     that grows with Level"). The data's cut (src/data/blessings.js BLESSING.cutPm) is the replayed chain's hr_level_costs row. A hero
     holding the Blessing dies with the browser closed (the tick's windows) and with the hunt viewed (a player's irregular instants):
     each door debits the share less the cut, the death log names the one Blessing and what it kept, and the Blessing is used up. */
  'DEATHXP-BLESS': async (db, M) => inTx(db, async () => {
    const problems = [];
    const top = M.BL.BLESSING.cutPm;
    if (!(top > 0 && top < 1000)) problems.push(`the Blessing's cut reads ${top} permille`);
    const row = Number(await one(db, 'select bless_cut_pm from public.hr_level_costs where id'));
    if (row !== top) problems.push(`hr_level_costs.bless_cut_pm reads ${row} after the chain, the data row ${top}`);
    if (await one(db, "select to_regclass('public.hr_blessing_tiers')::text") !== null) problems.push('hr_blessing_tiers still stands after the chain');
    const h = await hunter(db, M, { ...DOOMED, levelXpOver: 1 });
    await db.query(`insert into public.player_blessings (user_id, slot, tier, paid, bought_at) values ($1, 0, 1, 0, now() - interval '2 days')`, [UIDS[0]]);
    const door = async (cuts) => {
      await run(db, M, h.from, cuts);
      const s = await snapshot(db, h.sid, UIDS[0]);
      s.death_log = await one(db, 'select public.hr_death_log_view($1::uuid, 0)', [UIDS[0]]);
      s.held = Number(await one(db, 'select count(*) from public.player_blessings where user_id = $1 and slot = 0', [UIDS[0]]));
      return s;
    };
    await db.query('savepoint death_bless');
    const a = await door(ticksOf(90000, SPAN_MS));
    await db.query('rollback to savepoint death_bless');
    const b = await door((f) => attendedCuts(f, [a]));
    for (const [name, s] of [['the browser closed', a], ['the hunt viewed', b]]) {
      const death = (s.events || []).filter((e) => e[0] === 'death');
      if (death.length !== 1) { problems.push(`CONTROL (${name}): the hero died ${death.length} time(s)`); continue; }
      const log = (s.death_log || [])[0] || {};
      const paid = Number((s.death_xp || {}).level || 0), kept = Number((log.saved || {}).level || 0);
      const share = paid + kept, before = Number(s.level_xp) + paid;
      if (!(share > 0) || share !== Math.floor(before * M.HSD.DEATH_XP_LOSS)) problems.push(`${name}: the unblessed share was ${share} Level XP of ${before}, not DEATH_XP_LOSS of the total`);
      if (!(kept > 0) || kept !== Math.floor(share * top / 1000)) problems.push(`${name}: the Blessing kept ${kept} of ${share} Level XP, not floor(${share} x ${top} / 1000)`);
      if (log.blessings !== 1) problems.push(`${name}: the death log names ${log.blessings} Blessing(s) used, one was held`);
      if (s.held !== 0) problems.push(`${name}: ${s.held} Blessing(s) still held after the death`);
    }
    if (JSON.stringify([a.level_xp, a.death_xp]) !== JSON.stringify([b.level_xp, b.death_xp])) problems.push(`the two doors disagree: ${JSON.stringify([a.level_xp, a.death_xp])} with the browser closed, ${JSON.stringify([b.level_xp, b.death_xp])} with the hunt viewed`);
    return problems;
  }),
  'NO-DODGE': async (db, M) => inTx(db, async () => {
    const problems = [];
    const h = await hunter(db, M, { ...DOOMED });
    await db.query('savepoint no_dodge');
    await run(db, M, h.from, () => [h.from + SPAN_MS]);
    const a = await snapshot(db, h.sid, UIDS[0]);
    await db.query('rollback to savepoint no_dodge');
    const deathAt = Date.parse(((a.events || []).find((e) => e[0] === 'death') || [])[1]);
    if (!(a.session.end_reason === 'died' && Number.isFinite(deathAt))) return ['CONTROL: the doomed hero did not die (' + a.session.end_reason + ')'];
    /* The browser saw the death in its seeds; the player leaves three seconds before it. */
    await run(db, M, h.from, () => [deathAt - 3000]);
    await asUser(db, UIDS[0]);
    const lv = await one(db, 'select public.hr_hunt_leave(0, $1::uuid)', [idem()]);
    await db.query("select set_config('request.jwt.claim.sub', '', true)");
    if (!lv || lv.ok !== true) return ['the leave was refused: ' + JSON.stringify(lv)];
    await run(db, M, h.from, () => [h.from + SPAN_MS]);
    const b = await snapshot(db, h.sid, UIDS[0]);
    if (b.session.end_reason !== 'died') problems.push(`a leave before a foreseen death ended the hunt ${b.session.end_reason}, not died`);
    if (b.session.ended_at !== a.session.ended_at) problems.push(`the hunt ended at ${b.session.ended_at} with the leave, ${a.session.ended_at} without`);
    if (JSON.stringify(b.events) !== JSON.stringify(a.events)) problems.push('the death / end rows differ with the leave: ' + firstDiff(JSON.stringify(a.events), JSON.stringify(b.events)));
    return problems;
  }),
  /* EVERY LEVER THAT MOVES A FIGHT WAITS OUT THE SEEDS (1005-lever-horizon.sql; the 11-19 server audit, row 3). The browser holds the
     next 16 combat swings' seeds (32 s), so a lever that took hold at once could be pulled only when a death showed in them. The server
     clock is pinned and every settle runs at its cut's instant, as in production. A Level 5 hero at full HP among wolves (it dies some
     4.7 minutes in, with no food) is settled every 10 s (the hunt viewed)
     to 20 s before its death; 1 s later the player pulls a lever; the hunt then settles on every 10 s (VIEWED) or on the tick's 90 s
     windows (CLOSED). Each lever must leave the death exactly as it was with no lever: the same instant, the same price, and a Blessing
     bought there stays held, unused. CONTROL (EARLY): the same lever a minute into the hunt lands after its horizon and moves the
     death, so the lever matters and the deferral is not a drop. */
  'NO-DODGE-LEVERS': async (db, M) => inTx(db, async () => {
    const problems = [];
    const BASE = Date.UTC(2026, 9, 15, 12, 0, 0);
    const pinNow = (ms) => db.query(`select set_config('hr.test_now', $1, true)`, [new Date(ms).toISOString()]);
    const onClock = { clock: pinNow };
    await pinNow(BASE);
    const as = async (sql, args) => {
      await db.query('delete from public.hr_rate_counters');
      await asUser(db, UIDS[0]);
      try { return await one(db, sql, args); } finally { await db.query("select set_config('request.jwt.claim.sub', '', true)"); }
    };
    /* Two setups saved in town: 0 (the doomed hero's bar) and 1, the same gear, standing defensive. */
    const h = await hunter(db, M, { ...DOOMED, deadly: false, row: longDoomRow, hunt: HELD_HUNT, hp: null, fromMs: BASE, beforeEnter: async () => {
      /* (0 first: a save copies the setup in use into the one saved) */
      for (const [what, sql] of [['saving setup 0', `select public.hr_hunt_preset_save(0, 0, 'Brawl', $1::uuid)`],
        ['saving setup 1', `select public.hr_hunt_preset_save(0, 1, 'Guard', $1::uuid)`],
        ['setup 1 stands defensive', `select public.hr_action_set_options(0, 1, '{"stance": "defensive"}'::jsonb, $1::uuid)`]]) {
        const r = await as(sql, [idem()]);
        if (!r || r.ok !== true) throw new Error(`harness: ${what} answered ${JSON.stringify(r)}`);
      }
    } });
    const grid = (stepMs, after) => (f) => Array.from({ length: Math.ceil((f + SPAN_MS - after) / stepMs) }, (_, i) => Math.min(after + (i + 1) * stepMs, f + SPAN_MS));
    const look = async () => {
      const s = await snapshot(db, h.sid, UIDS[0]);
      s.held = Number(await one(db, 'select count(*) from public.player_blessings where user_id = $1 and slot = 0', [UIDS[0]]));
      return s;
    };
    const deathOf = (s) => Date.parse((((s && s.events) || []).find((e) => e[0] === 'death') || [])[1]);
    const LEVERS = {
      blessing: async () => as('select public.hr_blessing_buy(0, 1, (select public.hr_blessing_price(1, greatest(1, coalesce(public.hr_level_of($2::uuid, 0), 1)))), $1::uuid)', [idem(), UIDS[0]]),
      stance: async () => as(`select public.hr_action_set_options(0, 0, '{"stance": "defensive"}'::jsonb, $1::uuid)`, [idem()]),
      setup: async () => as('select public.hr_hunt_preset_apply(0, 1, $1::uuid)', [idem()]),
    };
    /* the hunt settled on a 10 s grid to `to`, the lever at `at`, then the rest on `after`'s grid */
    const play = async (lever, at, afterStep) => {
      await db.query('savepoint levers');
      try {
        const upTo = at === null ? h.from + SPAN_MS : h.from + Math.floor((at - h.from) / 10000) * 10000;
        await run(db, M, h.from, (f) => grid(10000, f)(f).filter((t) => t <= upTo), onClock);
        let r = null;
        if (lever) { await pinNow(at); r = await LEVERS[lever](); }
        if (at !== null) await run(db, M, h.from, () => grid(afterStep, upTo)(h.from), onClock);
        const s = await look();
        s.lever = r;
        return s;
      } finally { await db.query('rollback to savepoint levers'); }
    };
    const control = await play(null, null, 10000);
    const deathAt = deathOf(control);
    if (!(control.session.end_reason === 'died' && Number.isFinite(deathAt))) return [`CONTROL: the doomed hero did not die (${control.session.end_reason})`];
    if (!(deathAt - h.from > 120000)) return [`CONTROL: the death came ${deathAt - h.from} ms in; the arm needs two minutes of hunt before it`];
    if (control.held !== 0) problems.push(`CONTROL: ${control.held} Blessing(s) held with no lever`);
    const same = (s) => JSON.stringify([s.events, s.death_xp, s.level_xp, s.session.end_reason, s.session.ended_at]);
    for (const lever of Object.keys(LEVERS)) {
      /* EARLY: a minute in, far from the death: it lands after its horizon and the death moves (or is kept, for a Blessing). */
      const early = await play(lever, h.from + 60000 + 1000, 10000);
      if (!early.lever || early.lever.ok !== true) { problems.push(`CONTROL (${lever}, early): the lever was refused ${JSON.stringify(early.lever)}`); continue; }
      if (same(early) === same(control)) problems.push(`CONTROL (${lever}, early): a lever a minute in moved nothing; the arm cannot tell a deferral from a drop`);
      if (lever === 'blessing' && early.held !== 0) problems.push(`CONTROL (blessing, early): the Blessing bought a minute in was not used on the death (${early.held} held)`);
      /* LATE: 19 s before the death the viewer's seeds showed; then the hunt viewed (10 s) and the browser closed (90 s). */
      for (const [path, step] of [['the hunt viewed', 10000], ['the browser closed', 90000]]) {
        const late = await play(lever, deathAt - 19000, step);
        if (!late.lever || late.lever.ok !== true) { problems.push(`${lever} (${path}): the lever was refused ${JSON.stringify(late.lever)}`); continue; }
        if (same(late) !== same(control)) problems.push(`${lever} (${path}): a lever 19 s before a foreseen death moved it: ${firstDiff(same(control), same(late))}`);
        if (lever === 'blessing' && late.held !== 1) problems.push(`blessing (${path}): the Blessing bought inside the horizon was ${late.held === 0 ? 'used on the foreseen death' : `held ${late.held} times`}`);
      }
    }
    return problems;
  }),
  /* FLUSH-HORIZON (lane/c-settle-flush, 1052-settle-flush.sql, 30-plan L12): under the flush a viewed hunt's poll CONFIRMS through the
     shipped edge (settleHunt `confirm`) and saves only at the 90 s flush or at once on a death, so the browser holds seeds well past
     the last save. On a pinned clock: the hunt saved at F = 49 s before the death the control run shows; an unsaved confirm at F + 19 s
     writes no row and hands the browser seeds past that death; at F + 19.5 s (inside the bar edits' 20 s slack) a Blessing is bought,
     the stance set or the setup switched. THE HUNT VIEWED: a forced save at F + 35 s (any plain ask: past the saved
     clock's horizon, before the death), then the confirm door every 16 s; THE BROWSER CLOSED: the tick's 90 s windows. Each lever
     leaves the death exactly as it was (the Blessing held, unused). Red on the saved clock's horizon (1005 / 2026-10-31). CONTROL: the
     confirm door alone (no lever) writes what the 10 s saves write, and the unsaved confirm moved no row. */
  'FLUSH-HORIZON': async (db, M) => inTx(db, async () => {
    const problems = [];
    /* WHAT SAVES AT ONCE (hunt-settle.js flushDue, pure): each reason alone, and a quiet window under the flush saves nothing */
    const quiet = { pending: false, fromMs: 0, toMs: 60000, endMs: 60000 };
    const m1 = (x) => ({ members: [{ hunt: {}, delta: {}, levelUps: [], ...x }], events: [] });
    for (const [want, plan, out] of [[null, quiet, m1({})], ['pending', { ...quiet, pending: true }, m1({})],
      ['cut', { ...quiet, toMs: 50000 }, m1({})], ['flush', { ...quiet, toMs: M.HS.HUNT_FLUSH_MS, endMs: M.HS.HUNT_FLUSH_MS }, m1({})],
      ['ended', quiet, m1({ hunt: { ended: { reason: 'died' } } })], ['death', quiet, m1({ delta: { deaths: [{ monster: 'wolf' }] } })],
      ['level', quiet, m1({ levelUps: [{ skill: 'level', from: 5, to: 6 }] })], ['rare', quiet, m1({ hunt: { hints: { rare_drop: [{ item: 'x', at: 1 }] } } })],
      ['find', quiet, m1({ delta: { hearthfind: { item: 'x' } } })], ['prize', quiet, m1({ delta: { journal: { meta: { prize: true } } } })],
      ['floor', quiet, m1({ hunt: { tower: { floors: [31] } } })], ['rare_roll', quiet, { members: [], events: [{ type: 'rare_roll', atMs: 1 }] }],
      ['boss', quiet, { members: [], units: { 7: ['rat_king', 9, 9] }, events: [{ type: 'kill', atMs: 1, t: 7 }] }],
      [null, quiet, { members: [], units: { 7: ['rat', 9, 9] }, events: [{ type: 'kill', atMs: 1, t: 7 }, { type: 'kill', atMs: 1, t: 8 }] }]]) {
      const got = M.HS.flushDue(plan, out);
      if (got !== want) problems.push(`flushDue answered ${got} where ${want === null ? 'nothing is due' : want + ' saves at once'}`);
    }
    const BASE = Date.UTC(2026, 9, 15, 12, 0, 0);
    const pinNow = (ms) => db.query(`select set_config('hr.test_now', $1, true)`, [new Date(ms).toISOString()]);
    const onClock = { clock: pinNow };
    await pinNow(BASE);
    const as = async (sql, args) => {
      await db.query('delete from public.hr_rate_counters');
      await asUser(db, UIDS[0]);
      try { return await one(db, sql, args); } finally { await db.query("select set_config('request.jwt.claim.sub', '', true)"); }
    };
    await db.query('savepoint fh_arm');
    const h = await hunter(db, M, { ...DOOMED, deadly: false, row: longDoomRow, hunt: HELD_HUNT, hp: null, fromMs: BASE, beforeEnter: async () => {
      for (const [what, sql] of [['saving setup 0', `select public.hr_hunt_preset_save(0, 0, 'Brawl', $1::uuid)`],
        ['saving setup 1', `select public.hr_hunt_preset_save(0, 1, 'Guard', $1::uuid)`],
        ['setup 1 stands defensive', `select public.hr_action_set_options(0, 1, '{"stance": "defensive"}'::jsonb, $1::uuid)`]]) {
        const r = await as(sql, [idem()]);
        if (!r || r.ok !== true) throw new Error(`harness: ${what} answered ${JSON.stringify(r)}`);
      }
    } });
    const look = async () => {
      const s = await snapshot(db, h.sid, UIDS[0]);
      s.held = Number(await one(db, 'select count(*) from public.player_blessings where user_id = $1 and slot = 0', [UIDS[0]]));
      return s;
    };
    const deathOf = (s) => Date.parse((((s && s.events) || []).find((e) => e[0] === 'death') || [])[1]);
    const same = (s) => JSON.stringify([s.events, s.death_xp, s.level_xp, s.session.end_reason, s.session.ended_at]);
    /* THE VIEWED POLL: the shipped door, `confirm` on, the clock pinned at its instant */
    const confirm = async (t) => {
      await pinNow(t);
      return M.HS.settleHunt({ exec: makeExec(db), user: UIDS[0], slot: 0, mode: 'settle', bucket: null, project: true, live: true,
        confirm: true, grounds: groundsOf(M), atMs: t });
    };
    const LEVERS = {
      blessing: async () => as('select public.hr_blessing_buy(0, 1, (select public.hr_blessing_price(1, greatest(1, coalesce(public.hr_level_of($2::uuid, 0), 1)))), $1::uuid)', [idem(), UIDS[0]]),
      /* (no Leave: since 1191-leave-one-hero.sql it lands in its 4 to 6 s exit window, Tyler 2026-12-08; LEAVE-VIEWED / LEAVE-CLOSED) */
      stance: async () => as(`select public.hr_action_set_options(0, 0, '{"stance": "defensive"}'::jsonb, $1::uuid)`, [idem()]),
      setup: async () => as('select public.hr_hunt_preset_apply(0, 1, $1::uuid)', [idem()]),
    };
    const control = await (async () => {
      await db.query('savepoint flush');
      try { await run(db, M, h.from, ticksOf(10000, SPAN_MS), onClock); return await look(); } finally { await db.query('rollback to savepoint flush'); }
    })();
    const deathAt = deathOf(control);
    if (!(control.session.end_reason === 'died' && Number.isFinite(deathAt))) return [`CONTROL: the doomed hero did not die (${control.session.end_reason})`];
    if (!(deathAt - h.from > 120000)) return [`CONTROL: the death came ${deathAt - h.from} ms in; the arm needs two minutes of hunt before it`];
    const F = deathAt - 49000; const C = F + 19000; const L = F + 19500; const S = F + 35000;
    /* the hunt saved at F on a 10 s grid; then (viewed) the confirm at C, the lever at L, the forced save at S and the confirm door every
       16 s; or (closed) the confirm, the lever and the tick's 90 s windows from F */
    const play = async (lever, path) => {
      await db.query('savepoint flush');
      try {
        await run(db, M, h.from, (f) => [...ticksOf(10000, SPAN_MS)(f).filter((t) => t < F), F], onClock);
        const before = canon(await look());
        const c = await confirm(C);
        const moved = canon(await look()) !== before;
        let r = null;
        if (lever) { await pinNow(L); r = await LEVERS[lever](); }
        if (path === 'viewed') {
          await settleTo(db, M, S, onClock);
          for (let t = C + 16000; t <= h.from + SPAN_MS; t += 16000) {
            const v = await confirm(t);
            if (v.outcome === 'none') break;
          }
        } else {
          await run(db, M, h.from, () => Array.from({ length: Math.ceil((h.from + SPAN_MS - F) / 90000) }, (_, i) => Math.min(F + (i + 1) * 90000, h.from + SPAN_MS)), onClock);
        }
        const s = await look();
        Object.assign(s, { lever: r, confirmed: c, moved });
        return s;
      } finally { await db.query('rollback to savepoint flush'); }
    };
    /* CONTROL: the confirm door alone writes what the 10 s saves write, the unsaved confirm moved no row and showed the death's swing */
    const viewed = await play(null, 'viewed');
    if (!viewed.confirmed || viewed.confirmed.outcome !== 'confirmed') return [`CONTROL: the confirm at F + 19 s ${viewed.confirmed && viewed.confirmed.outcome}/${viewed.confirmed && viewed.confirmed.reason}, not an unsaved check`];
    if (viewed.moved) problems.push('the unsaved confirm moved a row');
    const chk = viewed.confirmed.body && viewed.confirmed.body.hunt_check;
    if (!chk || !(chk.settled_to_ms + 30000 >= deathAt) || !(chk.seeds && chk.seeds.list && chk.seeds.list.length === M.HS.LIVE_SEEDS)) {
      problems.push(`CONTROL: the unsaved confirm's seeds stop before the death (${chk && chk.settled_to_ms} + 30 s vs ${deathAt}): the arm shows no foreseen death`);
    }
    if (viewed.confirmed.body && (viewed.confirmed.body.hunt_track || viewed.confirmed.body.hunt_events)) problems.push('the unsaved confirm sent the window\'s track or events');
    if (same(viewed) !== same(control)) problems.push(`the confirm door wrote another hunt than the 10 s saves: ${firstDiff(same(control), same(viewed))}`);
    for (const lever of Object.keys(LEVERS)) {
      for (const path of ['viewed', 'closed']) {
        const late = await play(lever, path);
        if (!late.lever || late.lever.ok !== true) { problems.push(`${lever} (${path}): the lever was refused ${JSON.stringify(late.lever)}`); continue; }
        if (same(late) !== same(control)) problems.push(`${lever} (${path}): a lever after an unsaved confirm showed the death moved it: ${firstDiff(same(control), same(late))}`);
        if (lever === 'blessing' && late.held !== 1) problems.push(`blessing (${path}): the Blessing bought after the confirm was ${late.held === 0 ? 'used on the foreseen death' : `held ${late.held} times`}`);
      }
    }
    /* THE PARTY'S HOLD SEAT (1053-lever-gates.sql): it lands at once as a setting, and the engine plays it
       from the first window starting past the seed horizon (the lever's now + 34 s), never over the saved past or the seeds shown. The
       same shape on both paths: the hunt saved at F, an unsaved confirm at F + 19 s, the lever at F + 19.5 s, then the window the next
       save plays (it starts at the saved clock) reads the old value; THE HUNT VIEWED saves at F + 35 s (forced) and F + 56 s, THE BROWSER
       CLOSED at F + 90 s (the tick), and the window after a save past the horizon reads the new one. */
    const BF = BASE + 60000, BC = BF + 19000, BL = BF + 19500;
    const gate = async (label, build, pull, readOf, before, after) => {
      for (const path of ['viewed', 'closed']) {
        await db.query('rollback to savepoint fh_arm');
        await pinNow(BASE);
        await rewindDice(db);   // both paths hunt the same instance id, so the same dice
        const g = await build();
        await run(db, M, g.from, (f) => [...ticksOf(10000, 120000)(f).filter((t) => t < BF), BF], onClock);
        const c = await confirm(BC);
        if (!c || c.outcome !== 'confirmed') { problems.push(`CONTROL ${label} (${path}): the confirm at F + 19 s ${c && c.outcome}/${c && c.reason}`); continue; }
        await pinNow(BL);
        const r = await pull();
        if (!r || r.ok !== true) { problems.push(`${label} (${path}): the lever was refused ${JSON.stringify(r)}`); continue; }
        const read = async (atMs) => {
          await pinNow(atMs);
          const plan = await M.HS.readHuntSettle({ exec: makeExec(db), user: UIDS[0], slot: 0, grounds: groundsOf(M), atMs }, 'tick');
          return plan.answer ? { answer: plan.answer.reason } : readOf(plan);
        };
        const inside = await read(BF + 51000);
        if (JSON.stringify(inside) !== JSON.stringify(before)) problems.push(`${label} (${path}): the window from the saved clock plays ${JSON.stringify(inside)}, want ${JSON.stringify(before)} (the lever acted on swings already shown)`);
        for (const t of path === 'viewed' ? [BF + 35000, BF + 56000] : [BF + 90000]) await settleTo(db, M, t, onClock);
        const past = await read(BF + 150000);
        const ended = past.answer ? await one(db, "select coalesce(end_reason, '') || ' at ' || coalesce(ended_at::text, '') from public.hunt_sessions where id = $1", [g.sid]) : null;
        if (JSON.stringify(past) !== JSON.stringify(after)) problems.push(`${label} (${path}): the window past the horizon plays ${JSON.stringify(past)}${ended ? ' (the hunt ended ' + ended + ')' : ''}, want ${JSON.stringify(after)} (CONTROL: the deferral is not a drop)`);
      }
    };
    /* a Level 20 melee in its kit (tools/balance-sim/gear.mjs kitOf('tank', 20)), the shield making each a tank */
    const TANK = { ...STRONG, level: 20, inv: { cooked_shrimp: 60 }, bag: [{ item: 'cooked_shrimp', qty: 50 }], beforeEnter: undefined };
    const KIT = [['weapon', 'iron_sword'], ['shield', 'ironbound_shield'], ['helmet', 'iron_helm'], ['body', 'iron_platebody'], ['pants', 'iron_platelegs'],
      ['boots', 'iron_boots'], ['gloves', 'iron_gauntlets'], ['belt', 'iron_belt']];
    const shields = async (uids) => { for (const uid of uids) for (const [slot, item] of KIT) {
      await db.query('insert into public.player_equipment (user_id, slot, equip_slot, item_id) values ($1, 0, $2, $3) on conflict (user_id, slot, equip_slot) do update set item_id = excluded.item_id', [uid, slot, item]);
    } };
    await gate('the hold seat',
      () => hunter(db, M, { party: [TANK, TANK], fromMs: BASE, beforeEnter: () => shields(UIDS.slice(0, 2)) }),
      async () => {
        const seat = await one(db, 'select m.seat from public.hunt_party_members m join public.hunt_parties p on p.id = m.party_id where m.user_id = $1', [UIDS[1]]);
        const r = await as('select public.hr_party_hold_set(0, $2::int, $1::uuid)', [idem(), seat]);
        return r && r.ok === true && r.hold_seat === seat ? { ok: true } : r;
      },
      (plan) => ({ hold: plan.inst.hold_seat ?? null }), { hold: null }, { hold: 1 });
    fixtureRow = groundRow;
    return problems;
  }),
  /* WATCHED (lane/watched-stamp, 1060-watched-stamp.sql; AR-6 follow-up): the server marks what the player watched. THE HUNT VIEWED:
     every viewed ask through the shipped door (`live`; a start point, then the confirm door every 16 s, saved or not) marks the
     hero's numbers as the record it answered with says them (a saving ask's commit marks again, after its save) at its own instant;
     while the hero is watched the `watched` section is null. THE BROWSER CLOSED, THE GOODBYE LOST: the tick's 90 s windows settle 20 minutes on and
     move no mark; the return's first read names the last viewed ask's mark, so the card counts what the closed windows earned, never
     the watched minutes; the return's first viewed ask moves the mark and still names the absence's; a hero watched since a return
     over the gap old has no section. CONTROL: the watched minutes earned Level XP (else the arm proves nothing). */
  WATCHED: async (db, M) => inTx(db, async () => {
    const problems = [];
    const BASE = Date.UTC(2026, 9, 15, 12, 0, 0);
    const pinNow = (ms) => db.query(`select set_config('hr.test_now', $1, true)`, [new Date(ms).toISOString()]);
    await pinNow(BASE);
    const h = await hunter(db, M, { ...STRONG, fromMs: BASE });
    const xp = async () => Number(await one(db, 'select level_xp from public.player_state where user_id = $1 and slot = 0', [UID]));
    const row = async () => (await q(db, `select mark, away, floor(extract(epoch from at) * 1000)::bigint as at_ms,
      floor(extract(epoch from back) * 1000)::bigint as back_ms from public.hunt_watch where user_id = $1 and slot = 0`, [UID]))[0] || null;
    const section = async (t) => { await pinNow(t); return one(db, "select public.hr_state_of($1::uuid, 0)->'watched'", [UID]); };
    const ask = async (t, confirm) => {
      await pinNow(t);
      return M.HS.settleHunt({ exec: makeExec(db), user: UID, slot: 0, mode: 'settle', bucket: null, project: true, live: true,
        ...(confirm ? { confirm: true } : {}), grounds: groundsOf(M), atMs: t });
    };
    /* THE HUNT VIEWED: a start point at 16 s, then the confirm door every 16 s for four minutes */
    const xp0 = await xp();
    let last = null; let unsaved = 0; let saved = 0;
    for (let t = BASE + 16000, i = 0; t <= BASE + 4 * 60000; t += 16000, i++) {
      const v = await ask(t, i > 0);
      if (v.outcome === 'confirmed') unsaved++; else if (v.outcome === 'paid') saved++;
      /* the record the ask answered with: the saved Level XP after it (an unsaved confirm moved none) */
      const after = await xp();
      const r = await row();
      if (!r || r.mark.s !== h.sid || Number(r.mark.at) !== t || Number(r.at_ms) !== t || Number(r.mark.xp) !== after || r.mark.h !== 'mill_cellar'
          || !Number.isSafeInteger(r.mark.lv) || !Number.isSafeInteger(r.mark.kills) || !Number.isSafeInteger(r.mark.gold)) {
        problems.push(`viewed ask at +${(t - BASE) / 1000} s (${v.outcome}) marked ${JSON.stringify(r)}, want the session, its instant and the Level XP ${after} it answered with`); break;
      }
      if (r.away !== null) { problems.push(`continuous watching recorded an absence: ${JSON.stringify(r.away)}`); break; }
      if ((await section(t)) !== null) { problems.push(`a hero being watched has a section at +${(t - BASE) / 1000} s`); break; }
      last = r;
    }
    if (!last) return problems.length ? problems : ['harness: no viewed ask landed'];
    if (!unsaved || !saved) problems.push(`CONTROL: ${unsaved} unsaved and ${saved} saving asks; the arm needs both kinds of viewed ask`);
    const tLast = Number(last.at_ms);
    if (!(Number(last.mark.xp) > xp0)) return [...problems, `CONTROL: four watched minutes earned no Level XP (${xp0} -> ${last.mark.xp})`];
    /* THE BROWSER CLOSED: the tick's windows, no goodbye; no mark moves */
    await run(db, M, tLast, () => Array.from({ length: 13 }, (_, i) => tLast + (i + 1) * 90000), { clock: pinNow });
    const closed = await row();
    if (JSON.stringify(closed) !== JSON.stringify(last)) problems.push(`the tick moved the mark: ${JSON.stringify(closed)} (was ${JSON.stringify(last)})`);
    const xpBack = await xp();
    if (!(xpBack > Number(last.mark.xp))) return [...problems, `CONTROL: twenty closed minutes earned no Level XP (${last.mark.xp} -> ${xpBack})`];
    /* THE RETURN: its first read names the last viewed ask's mark, so the card counts only the closed minutes */
    const tBack = tLast + 20 * 60000 + 5000;
    const named = await section(tBack);
    if (JSON.stringify(named) !== JSON.stringify(last.mark)) problems.push(`the return's first read names ${JSON.stringify(named)}, not the last viewed ask's mark ${JSON.stringify(last.mark)}`);
    else if (xpBack - named.xp >= xpBack - xp0) problems.push('the card would count the watched minutes as away');
    /* ...its first viewed ask moves the mark and still names the absence's; a second inside the gap moves neither */
    await ask(tBack, false);
    const r1 = await row();
    if (!r1 || Number(r1.at_ms) !== tBack || JSON.stringify(r1.away) !== JSON.stringify(last.mark) || Number(r1.back_ms) !== tBack) {
      problems.push(`the return's first ask left ${JSON.stringify(r1)}`);
    }
    if (JSON.stringify(await section(tBack)) !== JSON.stringify(last.mark)) problems.push('after the return\'s first ask the section no longer names the absence\'s mark');
    await ask(tBack + 16000, true);
    const r2 = await row();
    if (!r2 || JSON.stringify(r2.away) !== JSON.stringify(last.mark) || Number(r2.back_ms) !== tBack) problems.push(`an ask inside the gap moved the absence: ${JSON.stringify(r2)}`);
    /* ...and a hero watched since a return over the gap old is being watched: no section */
    let tWatch = tBack + 16000;
    while (tWatch < tBack + 2 * 60000) { tWatch += 16000; await ask(tWatch, true); }
    const late = await section(tWatch);
    if (late !== null) problems.push(`${(tWatch - tBack) / 1000} s into the return, watched every 16 s, the section reads ${JSON.stringify(late)} (${JSON.stringify(await row())})`);
    return problems;
  }),
  PARITY: async (db, M) => inTx(db, async () => {
    const problems = [];
    const { sid } = await hunter(db, M, { ...STRONG, minutesAgo: 10, options: { stance: 'defensive', chase: false } });
    const exec = makeExec(db);
    await db.query('savepoint parity');
    const runs = {};
    for (const [door, go] of [
      /* 10 min owed, so each door lands it slice by slice (HUNT_SETTLE_SPAN_MS, lane/c-tick-span): the tick ONE slice a
         fire (fired until it has nothing more), the player's door slice after slice a call (its catch-up), the pieces
         slice by slice; all three must write the same rows */
      ['tick', async () => { let last = null; for (let k = 0; k < 12; k++) { const r = await M.HS.settleHunt({ exec, user: UID, slot: 0, mode: 'tick', session: sid, grounds: groundsOf(M) }); if (r.outcome !== 'paid') break; last = r; } return last; }],
      /* (the player's re-read asks again while its answer says behind: its own budget, on a wall clock, may stop a call early) */
      ['settle', async () => { let last = null; for (let k = 0; k < 12; k++) { const r = await M.HS.settleHunt({ exec, user: UID, slot: 0, mode: 'settle', minWindowMs: 0, grounds: groundsOf(M) }); if (r.outcome !== 'paid') break; last = r; if (!(r.body && r.body.hunt_behind_ms > 0)) break; } return last; }],
      ['pieces', async () => { const now = Number(await one(db, 'select floor(extract(epoch from now()) * 1000)::bigint')); return settleTo(db, M, now, {}); }],
    ]) {
      const r = await go();
      if (door !== 'pieces' && (!r || r.outcome !== 'paid')) problems.push(`CONTROL: the ${door} door did not pay (${r && r.outcome}/${r && r.reason})`);
      runs[door] = canon(await snapshot(db, sid));
      await db.query('rollback to savepoint parity');
    }
    if (runs.tick !== runs.settle) problems.push(`the tick and the player's settle wrote different rows ${firstDiff(runs.tick, runs.settle)}`);
    if (runs.tick !== runs.pieces) problems.push(`the tick and the composed pieces wrote different rows ${firstDiff(runs.tick, runs.pieces)}`);
    return problems;
  }),
  OWN: async (db, M) => inTx(db, async () => {
    const problems = [];
    const { sid, from } = await hunter(db, M, { ...WEAK, options: { supply_source: 'mine', on_empty: 'switch' }, gold: 100000,
      inv: { cooked_shrimp: 40 }, bag: [{ item: 'cooked_shrimp', qty: 40 }] });
    await run(db, M, from, ticksOf(90000, SPAN_MS));
    const s = await snapshot(db, sid);
    const used = s.bag.cooked_shrimp[0] - s.bag.cooked_shrimp[1];
    const own = s.ledger && s.ledger.supply_own;
    if (!(used > 0)) problems.push('CONTROL: the hero ate nothing');
    if (!own || Number(own[0]) !== 0 || Number(own[1]) !== -used) problems.push(`supply_own rows ${JSON.stringify(own)} do not journal ${used} units at no gold`);
    if (s.tally.supplies.cooked_shrimp !== used) problems.push(`the tally's own supplies ${JSON.stringify(s.tally.supplies)} are not the ${used} units used`);
    const heals = await one(db, `select coalesce(sum((x.value->>'qty')::int), 0)::int from public.player_ledger l, jsonb_each(l.meta->'items') x
       where l.session_id = $1 and l.intent = 'supply_buy' and x.key = any($2::text[])`, [sid, M.SB.BASIC_SUPPLIES.filter((b) => b.kind === 'heal').map((b) => b.id)]);
    if (heals && s.bag.cooked_shrimp[1] > 0) problems.push(`the store sold ${heals} food while own food was left`);
    return problems;
  }),
  /* OWN DRINKS (lane c-own-drinks-settle): a crafted drink is packed (src/shell/hunt-list.js packFor) and
     spent from the bag exactly like own food. The session half once admitted only heal / ammo uses, so
     every window that drank one was refused kind_not_used and the sixth in a row forfeited the hunt
     (2026-12-16-own-drinks-settle.sql admits `mana`). BOTH PATHS: the browser closed (the world
     tick's door, 90 s windows) and the hunt viewed (the player's settle door, project + live). */
  'OWN-DRINK': async (db, M) => inTx(db, async () => {
    const problems = [];
    const bar = [
      { action: { type: 'consume', id: 'cooked_shrimp' }, conditions: [{ metric: 'self_hp_pct', op: 'lt', value: 60 }], join: 'and' },
      { action: { type: 'consume', id: 'turnip_juice' }, conditions: [{ metric: 'self_mana_pct', op: 'lte', value: 100 }], join: 'and' }];
    const h = await hunter(db, M, { ...STRONG, minutesAgo: 6, options: { slots: bar },
      inv: { cooked_shrimp: 30, turnip_juice: 400 }, bag: [{ item: 'cooked_shrimp', qty: 25 }, { item: 'turnip_juice', qty: 400 }] });
    const exec = makeExec(db);
    const to = h.from + 5 * 60000;
    const doors = {
      closed: { mode: 'tick', session: h.sid, cuts: ticksOf(90000, to - h.from)(h.from) },
      viewed: { mode: 'settle', bucket: null, project: true, live: true, cuts: [h.from + 12345, h.from + 95000, h.from + 181111, to] },
    };
    await db.query('savepoint own_drink');
    for (const [path, d] of Object.entries(doors)) {
      const { cuts, ...door } = d;
      for (const t of cuts) {
        const r = await M.HS.settleHunt({ exec, user: UID, slot: 0, grounds: groundsOf(M), atMs: t, ...door });
        if (!r || r.outcome !== 'paid') { problems.push(`${path}: the window to +${t - h.from} ms answered ${r && r.outcome}/${r && r.reason} ${JSON.stringify(r && r.body).slice(0, 200)}`); break; }
      }
      const s = await snapshot(db, h.sid);
      const drunk = s.bag.turnip_juice[0] - s.bag.turnip_juice[1];
      const eaten = s.bag.cooked_shrimp[0] - s.bag.cooked_shrimp[1];
      const own = s.ledger && s.ledger.supply_own;
      if (!(drunk > 0)) problems.push(`${path}: CONTROL: the hero drank nothing from its bag`);
      if (Date.parse(s.session.settled_to) !== to) problems.push(`${path}: the hunt settled to ${s.session.settled_to}, not +${to - h.from} ms`);
      if (s.tally.supplies.turnip_juice !== drunk) problems.push(`${path}: the tally's own drinks ${JSON.stringify(s.tally.supplies)} are not the ${drunk} drunk`);
      if (!own || Number(own[0]) !== 0 || Number(own[1]) !== -(drunk + eaten)) problems.push(`${path}: supply_own rows ${JSON.stringify(own)} do not journal ${drunk + eaten} units at no gold`);
      const bought = await one(db, `select count(*)::int from public.player_ledger where session_id = $1 and intent = 'supply_buy'`, [h.sid]);
      if (bought) problems.push(`${path}: the store sold ${bought} time(s) while own stock was left`);
      await db.query('rollback to savepoint own_drink');
    }
    /* One drink past the bag (inside the window's lane cap) is refused and moves nothing. */
    await db.query('rollback'); await db.query('begin');
    const k = await hunter(db, M, { ...STRONG, minutesAgo: 6, options: { slots: bar },
      inv: { cooked_shrimp: 30, turnip_juice: 3 }, bag: [{ item: 'cooked_shrimp', qty: 25 }, { item: 'turnip_juice', qty: 3 }] });
    const g0 = Number(await one(db, 'select coalesce((select w.gold from public.account_wallet w where w.user_id = $1), 0)', [UID]));
    const x = await settleTo(db, M, k.from + 60000, { tamper: (c) => { c.members[0].hunt.uses = { ...(c.members[0].hunt.uses || {}), turnip_juice: 4 }; } });
    if (!x.res || x.res.error !== 'bag_short') problems.push(`a drink past the bag answered ${JSON.stringify(x.res).slice(0, 200)}, want bag_short`);
    if (Number(await one(db, 'select coalesce((select w.gold from public.account_wallet w where w.user_id = $1), 0)', [UID])) !== g0
        || Number(await one(db, `select qty_left from public.hunt_bag where session_id = $1 and item_id = 'turnip_juice'`, [k.sid])) !== 3) {
      problems.push('a drink past the bag moved the purse or the bag');
    }
    return problems;
  }),
  /* CARRY IN MID-HUNT (Tyler 2026-11-02, "Yes, add a press", from Andy's report; 2027-02-21-hunt-carry-in.sql
     hr_hunt_restock, the client's verb). The bar names the hero's own Cooked Shrimp first and the store's Salted Shrimp
     behind it; Enter packed none, so the store feeds it. The hero carries its bag's shrimp into the running hunt and
     the next windows eat THOSE before the store. BOTH PATHS: the browser closed (the tick's door) and the hunt viewed
     (the player's settle door), the carry at the same boundary, the same rows. THE RACES, in every order the locks
     admit (PGlite is one backend: the locks decide WHICH order, each order is played here): a carry between a
     settle's read and its commit; two carries at once (two keys add up; one key moves once); a carry racing the end
     (the end's close gives it back whole; after the end, no_hunt; a pending Leave, hunt_leaving). The server clock is
     pinned to each cut, so the carry's 20 s slack is measured as in production. */
  'CARRY-IN': async (db, M) => {
    const problems = [];
    const FROM = Date.UTC(2026, 9, 29, 12, 0, 0);
    const pinNow = (ms) => db.query(`select set_config('hr.test_now', $1, true)`, [new Date(ms).toISOString()]);
    const exec = makeExec(db);
    const eat = (id) => ({ action: { type: 'consume', id }, conditions: [{ metric: 'self_hp_pct', op: 'lt', value: 99 }], join: 'and' });
    const HERO = { ...WEAK, fromMs: FROM, gold: 100000, inv: { cooked_shrimp: 100 }, bag: [],
      options: { supply_source: 'mine', on_empty: 'switch', gold_floor: 0, slots: [eat('cooked_shrimp'), eat('salted_shrimp')] } };
    const heals = M.SB.BASIC_SUPPLIES.filter((b) => b.kind === 'heal').map((b) => b.id);
    const boughtFood = (sid, afterId) => one(db, `select coalesce(sum((x.value->>'qty')::int), 0)::int from public.player_ledger l, jsonb_each(l.meta->'items') x
       where l.session_id = $1 and l.intent = 'supply_buy' and l.id > $2 and x.key = any($3::text[])`, [sid, afterId, heals]);
    const mark = async () => Number(await one(db, 'select coalesce(max(id), 0)::bigint from public.player_ledger'));
    const line = async (sid) => (await q(db, `select qty_loaded::int l, qty_left::int r from public.hunt_bag where session_id = $1 and item_id = 'cooked_shrimp'`, [sid]))[0] || null;
    const stored = async () => Number(await one(db, `select coalesce((select qty from public.account_bank where user_id = $1 and item_id = 'cooked_shrimp'), 0)::int`, [UID]));
    const held = async () => Number(await one(db, `select coalesce((select qty from public.player_inventory where user_id = $1 and slot = 0 and item_id = 'cooked_shrimp'), 0)::int`, [UID]));
    /* CARRY-HORIZON (1129-carry-horizon.sql): the carried units on their way (hunt_bag_pending), and when they land */
    const pend = async (sid) => Number(await one(db, `select coalesce(sum(qty), 0)::int from public.hunt_bag_pending where session_id = $1 and item_id = 'cooked_shrimp'`, [sid]));
    const landsAt = async (sid) => { const v = await one(db, 'select floor(extract(epoch from carry_at) * 1000)::bigint from public.hunt_sessions where id = $1', [sid]); return v == null ? null : Number(v); };
    const carry = async (qty, key) => {
      await asUser(db, UID);
      try { return await one(db, `select public.hr_hunt_restock(0, 'cooked_shrimp', $1::bigint, $2::uuid)`, [qty, key || idem()]); }
      finally { await db.query(`select set_config('request.jwt.claim.sub', '', true)`); }
    };
    const settleAt = async (door, t) => { await pinNow(t); return M.HS.settleHunt({ exec, user: UID, slot: 0, grounds: groundsOf(M), atMs: t, ...door }); };
    /* THE READ AND THE PROPOSAL of one window to `t`, then `between()`, then its COMMIT (hunt-settle.js's three pieces). */
    const raced = async (t, between) => {
      await pinNow(t);
      const plan = await M.HS.readHuntSettle({ exec, user: UID, slot: 0, grounds: groundsOf(M), atMs: t }, 'tick');
      if (plan.answer) return { skipped: plan.answer.reason };
      const p = await M.HS.proposeHuntSettle(plan, plan.toMs, 0);
      if (!p.out.accrued) return { skipped: p.out.reason };
      const mid = await between(p.commit);
      return { mid, uses: Number((p.commit.members[0].hunt.uses || {}).cooked_shrimp || 0), res: await M.HS.commitHuntSettle(exec, { ...p.commit, project: null }) };
    };

    /* (1) BOTH PATHS: the store feeds the bar, the carry lands at +60 s, the carried shrimp are eaten before the store. */
    const doors = {
      closed: { door: { mode: 'tick' }, before: [30000, 60000], after: [90000, 150000, 180000] },
      viewed: { door: { mode: 'settle', bucket: null, project: true, live: true }, before: [17345, 41111, 60000], after: [77777, 133333, 180000] },
    };
    const seen = {};
    await inTx(db, async () => {
      await pinNow(FROM);
      const h = await hunter(db, M, HERO);
      await db.query('savepoint carry_paths');
      for (const [path, d] of Object.entries(doors)) {
        const door = d.door.mode === 'tick' ? { ...d.door, session: h.sid } : d.door;
        const go = async (cuts) => {
          for (const t of cuts) {
            const r = await settleAt(door, h.from + t);
            if (!r || r.outcome !== 'paid') { problems.push(`${path}: the window to +${t} ms answered ${r && r.outcome}/${r && r.reason} ${JSON.stringify(r && r.body).slice(0, 200)}`); return false; }
          }
          return true;
        };
        if (await go(d.before)) {
          if (!((await boughtFood(h.sid, 0)) > 0)) problems.push(`${path}: CONTROL: with no shrimp packed the store sold no food before the carry`);
          if (await line(h.sid)) problems.push(`${path}: CONTROL: Enter packed the shrimp`);
          /* more than the food lane can eat in the windows after it (one a 2 s lane), so "before the store" always binds */
          const c = await carry(90);
          /* CARRY-HORIZON (1129-carry-horizon.sql): the bag pays at the press; the units land at the seed horizon, on a pending line until then */
          if (!c || c.ok !== true || c.left !== 0 || c.pending !== 90 || c.have !== 10 || c.qty !== 90) problems.push(`${path}: the carry answered ${JSON.stringify(c)}`);
          const lands = await landsAt(h.sid);
          if (!(lands >= h.from + 60000 + 32000) || await line(h.sid) || await pend(h.sid) !== 90) {
            problems.push(`${path}: the carry joined the hunt bag at the press, or lands at ${lands && new Date(lands).toISOString()}, inside the seeds shown`);
          }
          /* every window after the press, each with its start: none that starts before lands_at eats a carried shrimp, and the store
             sells no food from the first window that starts at or after it while a carried shrimp is left */
          let after = null;
          const each = async (cuts) => {
            for (const t of cuts) {
              const from0 = Number(await one(db, 'select floor(extract(epoch from settled_to) * 1000)::bigint from public.hunt_sessions where id = $1', [h.sid]));
              const l0 = await line(h.sid);
              const r = await settleAt(door, h.from + t);
              if (!r || r.outcome !== 'paid') { problems.push(`${path}: the window to +${t} ms answered ${r && r.outcome}/${r && r.reason} ${JSON.stringify(r && r.body).slice(0, 200)}`); return false; }
              const l1 = await line(h.sid);
              if (from0 < lands && l1 && l0 && l1.r < l0.r) problems.push(`${path}: the window from ${new Date(from0).toISOString()} ate a carried shrimp before it landed at ${new Date(lands).toISOString()}`);
              if (after === null && l1) after = await mark();
            }
            return true;
          };
          if (await each(d.after)) {
            const s = await snapshot(db, h.sid);
            const l = await line(h.sid);
            const used = l ? l.l - l.r : 0;
            if (!l || l.l !== 90 || await pend(h.sid) !== 0) problems.push(`${path}: the hunt bag's shrimp line is ${JSON.stringify(l)}, not 90 carried in and landed`);
            if (!(used > 0)) problems.push(`${path}: the hero ate none of the 90 Cooked Shrimp it carried in`);
            if (!l || !(l.r > 0)) problems.push(`${path}: CONTROL: the carried shrimp ran out, so "before the store" does not bind (${JSON.stringify(l)})`);
            else if (after === null || (await boughtFood(h.sid, after)) > 0) problems.push(`${path}: the store sold food while ${l.r} carried shrimp were left`);
            if (s.inv.cooked_shrimp !== 10) problems.push(`${path}: the bag holds ${s.inv.cooked_shrimp} shrimp, not the 10 left after the carry`);
            if (!s.ledger.hunt_pack || Number(s.ledger.hunt_pack[1]) !== 90) problems.push(`${path}: the hunt's journal packed ${JSON.stringify(s.ledger.hunt_pack)}, not the 90 carried`);
            if (!s.ledger.supply_own || Number(s.ledger.supply_own[1]) !== -used) problems.push(`${path}: supply_own ${JSON.stringify(s.ledger.supply_own)} is not the ${used} eaten`);
            seen[path] = s;
          }
        }
        await db.query('rollback to savepoint carry_paths');
      }
    });
    if (seen.closed && seen.viewed && canon(seen.closed) !== canon(seen.viewed)) {
      problems.push(`a carry with the browser closed and with the hunt viewed wrote different rows ${firstDiff(canon(seen.closed), canon(seen.viewed))}`);
    }

    /* (2) A CARRY BETWEEN A SETTLE'S READ AND ITS COMMIT: the window was priced on the 40 packed; the commit debits what it
       used from the line AS IT STANDS, so the 55 carried are neither spent nor lost by it, and the next windows eat them
       before the store. The carry costs the settle no retry (its CAS is the world's swing, which a carry never moves). */
    await inTx(db, async () => {
      await pinNow(FROM);
      const h = await hunter(db, M, { ...HERO, inv: { cooked_shrimp: 110 }, bag: [{ item: 'cooked_shrimp', qty: 40 }] });
      const x = await raced(h.from + 20000, () => carry(55));
      if (x.skipped || !x.res || x.res.ok !== true) { problems.push(`race: the settle read before the carry answered ${JSON.stringify(x.skipped || x.res).slice(0, 300)}`); return; }
      if (!x.mid || x.mid.ok !== true) problems.push(`race: the carry mid-settle answered ${JSON.stringify(x.mid)}`);
      if (!(x.uses > 0)) problems.push('race: CONTROL: the window read before the carry ate none of the packed shrimp');
      const l = await line(h.sid);
      /* CARRY-HORIZON (1129-carry-horizon.sql): the 55 wait on their pending line (they land at the seed horizon, past this window) */
      if (!l || l.l !== 40 || l.r !== 40 - x.uses || await pend(h.sid) !== 55) {
        problems.push(`race: the line is ${JSON.stringify(l)} (pending ${await pend(h.sid)}) after a window that ate ${x.uses}, want loaded 40, left ${40 - x.uses}, 55 on their way`);
      }
      if (await held() !== 15) problems.push(`race: the bag holds ${await held()} shrimp, not 15`);
      /* to +180 s, as (1) runs: on the formula's rats (lane/b-ground-formula-2, fewer bites) a hero full after the race's window
         went 60 s unhurt, so two windows to +80 s ate nothing. The store may sell food until the carry lands (the window to it), never after. */
      let after = null, lr = null;
      for (const t of [50000, 80000, 120000, 180000]) {
        await settleAt({ mode: 'tick', session: h.sid }, h.from + t);
        const lt = await line(h.sid);
        if (after === null && lt && lt.l === 95) { after = await mark(); lr = lt; }
      }
      const l2 = await line(h.sid);
      if (!lr) problems.push(`race: the 55 never landed (line ${JSON.stringify(l2)}, pending ${await pend(h.sid)})`);
      if (!l2 || !lr || !(l2.r < lr.r)) problems.push(`race: the next windows ate none of the carried shrimp (${JSON.stringify(lr)} -> ${JSON.stringify(l2)})`);
      if (!l2 || !(l2.r > 0)) problems.push(`race: CONTROL: the carried shrimp ran out, so "before the store" does not bind (${JSON.stringify(l2)})`);
      else if ((await boughtFood(h.sid, after)) > 0) problems.push(`race: the store sold food while ${l2.r} carried shrimp were left`);
      const bagSide = Number(await one(db, `select coalesce(sum(qty), 0)::int from public.player_ledger where session_id = $1 and kind = 'hunt' and meta->>'side' = 'bag' and item_id = 'cooked_shrimp'`, [h.sid]));
      const own = Number(await one(db, `select coalesce(sum((meta->'items'->>'cooked_shrimp')::int), 0)::int from public.player_ledger where session_id = $1 and intent = 'supply_own'`, [h.sid]));
      if (l2 && bagSide - own !== l2.r) problems.push(`race: the journal (packed ${bagSide}, eaten ${own}) does not leave the line's ${l2.r}`);
    });

    /* (3) TWO CARRIES AT ONCE: two keys add up; the same key again answers the same and moves nothing. */
    await inTx(db, async () => {
      await pinNow(FROM);
      const h = await hunter(db, M, HERO);
      await settleAt({ mode: 'tick', session: h.sid }, h.from + 10000);
      const ka = idem();
      const a = await carry(5, ka);
      const b = await carry(7);
      const a2 = await carry(5, ka);
      if (!a || a.ok !== true || !b || b.ok !== true) problems.push(`two carries: ${JSON.stringify(a)} / ${JSON.stringify(b)}`);
      if (canon(a2) !== canon(a)) problems.push(`one key twice answered ${JSON.stringify(a2)}, not the first answer ${JSON.stringify(a)}`);
      const l = await line(h.sid);
      /* CARRY-HORIZON (1129-carry-horizon.sql): both on their way, none in the hunt bag before the seed horizon */
      if (l || await pend(h.sid) !== 12 || await held() !== 88) problems.push(`two carries left the line ${JSON.stringify(l)}, ${await pend(h.sid)} on their way and the bag ${await held()}, want none / 12 / 88`);
      const pairs = Number(await one(db, `select count(*)::int from public.player_ledger where user_id = $1 and slot = 0 and intent = 'hunt_pack' and item_id = 'cooked_shrimp'`, [UID]));
      if (pairs !== 4) problems.push(`two carries journalled ${pairs} hunt_pack rows, not two pairs`);
    });

    /* (4) A CARRY RACING THE END. Read first, carry, then the commit that ends the hunt (its stamina runs out in the
       window, before the carry's seed horizon): the close gives back the 25 whole, off their pending line. After the end, no_hunt. Past the slack, settle_first; a Leave
       pending, hunt_leaving. Nothing moves on a refusal. */
    await inTx(db, async () => {
      await pinNow(FROM);
      const h = await hunter(db, M, { ...HERO, stamina: 25000 });
      await settleAt({ mode: 'tick', session: h.sid }, h.from + 10000);
      const x = await raced(h.from + 30000, () => carry(25));
      if (x.skipped || !x.res || x.res.ok !== true || !x.mid || x.mid.ok !== true) { problems.push(`end race: ${JSON.stringify(x.skipped || x.res).slice(0, 200)} / carry ${JSON.stringify(x.mid)}`); return; }
      const s = await snapshot(db, h.sid);
      if (s.session.end_reason !== 'stamina') problems.push(`end race: CONTROL: the window did not end the hunt on stamina (${s.session.end_reason})`);
      const l = await line(h.sid);
      if (l || await pend(h.sid) !== 0 || await held() + await stored() !== 100 || await stored() < 25) problems.push(`end race: the close left the line ${JSON.stringify(l)}, ${await pend(h.sid)} on their way and the bag ${await held()} with ${await stored()} in Storage, want the 25 back home, in Storage (1970), 100 in all`);
      if (Number(await one(db, `select coalesce(sum(qty), 0)::int from public.player_ledger where session_id = $1 and kind = 'hunt' and meta->>'side' = 'bag'`, [h.sid])) !== 0) {
        problems.push('end race: the ended hunt\'s bag journal does not balance to 0');
      }
      const late = await carry(5);
      if (!late || late.error !== 'no_hunt' || await held() + await stored() !== 100) problems.push(`a carry after the end answered ${JSON.stringify(late)} (bag ${await held()})`);
    });
    await inTx(db, async () => {
      await pinNow(FROM);
      const h = await hunter(db, M, HERO);
      await settleAt({ mode: 'tick', session: h.sid }, h.from + 10000);
      await pinNow(h.from + 31000);
      const slow = await carry(5);
      if (!slow || slow.error !== 'settle_first') problems.push(`a carry 21 s past the settle answered ${JSON.stringify(slow)}`);
      await pinNow(h.from + 20000);
      await asUser(db, UID);
      const lv = await one(db, 'select public.hr_hunt_leave(0, $1::uuid)', [idem()]);
      if (!lv || lv.ok !== true) problems.push(`CONTROL: Leave answered ${JSON.stringify(lv)}`);
      const leaving = await carry(5);
      if (!leaving || leaving.error !== 'hunt_leaving') problems.push(`a carry with a Leave pending answered ${JSON.stringify(leaving)}`);
      if (await line(h.sid) || await pend(h.sid) || await held() !== 100) problems.push('a refused carry moved the shrimp');
    });
    return problems;
  },
  /* CARRY-IN-IDEM: a second apply of 2027-02-21-hunt-carry-in.sql (its §3 self-check included) is byte-identical: the
     verb's body and grants, and its client baseline row (§0 accepts its own post-image). */
  'CARRY-IN-IDEM': async (db) => inTx(db, async () => {
    const image = () => one(db, `select jsonb_build_object(
        'def', md5(replace(pg_get_functiondef('public.hr_hunt_restock(integer,text,bigint,uuid)'::regprocedure), chr(13), '')),
        'acl', (select proacl::text from pg_proc where oid = 'public.hr_hunt_restock(integer,text,bigint,uuid)'::regprocedure),
        'view', md5(replace(pg_get_functiondef('public.hr_hunt_settings_view(uuid,integer)'::regprocedure), chr(13), '')),
        'view_acl', (select proacl::text from pg_proc where oid = 'public.hr_hunt_settings_view(uuid,integer)'::regprocedure),
        'state', md5(replace(pg_get_functiondef('public.hr_hunt_rune_state(uuid,integer,uuid,text)'::regprocedure), chr(13), '')),
        'state_acl', (select proacl::text from pg_proc where oid = 'public.hr_hunt_rune_state(uuid,integer,uuid,text)'::regprocedure),
        'baseline', (select jsonb_agg(to_jsonb(b) order by b.grantee) from public.hr_client_rpc_baseline b where b.proname = 'hr_hunt_restock'))`);
    /* The view moved on (2027-03-08-rune-ladder-slots.sql): this file's §0 accepts only its own two images, so its own image goes back first, inside this rolled-back transaction.
       Its 4-argument hr_hunt_rune_state was dropped by 2027-03-24-rune-supply.sql (the ticked runes' 5-argument form replaced it), so it goes back the same way. */
    const carryIn = readFileSync(join(ROOT, 'supabase', 'migrations', '2027-02-21-hunt-carry-in.sql'), 'utf8').replace(/\r\n/g, '\n');
    /* The verb moved on too (1129-carry-horizon.sql: a carry lands at the seed horizon), with its baseline row's note: both go back the same way. */
    for (const head of ['create or replace function public.hr_hunt_rune_state(p_user uuid, p_slot int, p_session uuid, p_ability text)',
      'create or replace function public.hr_hunt_settings_view(p_user uuid, p_slot int)',
      'create or replace function public.hr_hunt_restock(p_slot int, p_item text, p_qty bigint, p_idem uuid)', 'update public.hr_client_rpc_baseline']) {
      const from = carryIn.indexOf(head);
      if (from < 0) return ['HARNESS: 2027-02-21-hunt-carry-in.sql no longer creates ' + head];
      const tail = head.startsWith('update') ? "and grantee = 'authenticated';" : 'end $$;';
      const end = carryIn.indexOf(tail, from) + tail.length;
      await db.exec(carryIn.slice(from, end));
    }
    await db.exec('revoke execute on function public.hr_hunt_rune_state(uuid, int, uuid, text) from public, anon, authenticated, service_role');
    await db.exec('revoke execute on function public.hr_hunt_settings_view(uuid, int) from public, anon, authenticated, service_role');
    /* The rune gates moved on too (the designer's ruling 29 section 7 item 10: each tier at the Level the old careers reached it, Graven Fire at
       Magic 71 in hr_hunt_rune_spells, 1069-wave3-moves-rune-spells): this file's §3(h) sets Magic 60 and reads its Graven rune as unlocked, the
       gate it was written on, so Fireball's Graven gate goes back to 60 the same way, inside this rolled-back transaction. */
    await db.exec(`do $$ declare v jsonb := jsonb_set(public.hr_hunt_rune_spells(), '{fireball,runes,graven_fire_rune}', '60'); begin
      execute format('create or replace function public.hr_hunt_rune_spells() returns jsonb language sql immutable parallel safe set search_path = public, pg_catalog as %L', 'select ' || quote_literal(v::text) || '::jsonb');
    end $$;`);
    const before = await image();
    try { await db.exec(carryIn); }
    catch (e) { return [`the second apply RAISED: ${String(e.message).split('\n')[0]}`]; }
    const after = await image();
    if (!before || !before.baseline) return [`CONTROL: the replay holds no hr_hunt_restock baseline row: ${JSON.stringify(before)}`];
    return canon(after) === canon(before) ? [] : [`a second apply moved ${firstDiff(canon(before), canon(after))}`];
  }),
  /* HUNT-EQUIP (1175-hunt-equip.sql; Tyler 2026-12-06): A HUNTING HERO PUTS ON AN UPGRADE FROM ITS BAG, armor freely and the weapon only for
     one of its type, and the engine plays it from the seed horizon on both doors. */
  'HUNT-EQUIP': async (db, M) => {
    const problems = [];
    const FROM = Date.UTC(2026, 9, 29, 12, 0, 0);
    const pinNow = (ms) => db.query(`select set_config('hr.test_now', $1, true)`, [new Date(ms).toISOString()]);
    const exec = makeExec(db);
    const BAG = { cooked_shrimp: 60, iron_sword: 1, bronze_helm: 1, practice_bow: 1, practice_shield: 1, apprentice_body: 1, practice_crossbow: 1,
      practice_hatchets: 1, bronze_rimmed_shield: 1, practice_wand: 1, practice_staff: 1, practice_spellbook: 1 };
    const wearing = (set) => async () => {
      await db.query('delete from public.player_equipment where user_id = $1 and slot = 0', [UID]);
      for (const [k, v] of Object.entries(set)) await db.query('insert into public.player_equipment (user_id, slot, equip_slot, item_id) values ($1, 0, $2, $3)', [UID, k, v]);
    };
    const SWORD = { weapon: 'practice_sword', body: 'bronze_platebody' };
    const HERO = (set, o = {}) => ({ ...STRONG, minutesAgo: undefined, fromMs: FROM, inv: BAG, ...o, beforeEnter: wearing(set) });
    const press = async (ops, key) => {
      await asUser(db, UID);
      try { return await one(db, 'select public.hr_hunt_equip(0, $1::jsonb, $2::uuid)', [JSON.stringify(ops), key || idem()]); }
      finally { await db.query(`select set_config('request.jwt.claim.sub', '', true)`); }
    };
    const worn = async () => (await one(db, `select coalesce(jsonb_object_agg(equip_slot, item_id), '{}'::jsonb) from public.player_equipment where user_id = $1 and slot = 0`, [UID])) || {};
    const held = async (id) => Number(await one(db, 'select coalesce((select qty from public.player_inventory where user_id = $1 and slot = 0 and item_id = $2), 0)::int', [UID, id]));
    const pend = async (sid) => q(db, `select equip_slot, item_id, floor(extract(epoch from lands_at) * 1000)::bigint as at from public.hunt_equip_pending where session_id = $1 order by equip_slot`, [sid]);
    const settledTo = async (sid) => Number(await one(db, 'select floor(extract(epoch from settled_to) * 1000)::bigint from public.hunt_sessions where id = $1', [sid]));
    const units = async (id) => Number(await one(db, `select (select coalesce(sum(qty), 0) from public.player_inventory where user_id = $1 and slot = 0 and item_id = $2)
        + (select count(*) from public.player_equipment where user_id = $1 and slot = 0 and item_id = $2)
        + (select count(*) from public.hunt_equip_pending where user_id = $1 and slot = 0 and item_id = $2)`, [UID, id]));
    const equipRows = async () => q(db, `select intent, meta->'ops' as ops from public.player_ledger where user_id = $1 and kind = 'equip' order by id`, [UID]);
    const settleAt = async (door, t) => { await pinNow(t); return M.HS.settleHunt({ exec, user: UID, slot: 0, grounds: groundsOf(M), atMs: t, ...door }); };

    /* (1) BOTH PATHS: a sword for a sword and a heavy helm into the empty slot, pressed at +30 s. They leave the bag at the press and go on at
       the seed horizon: every window that ends short of it leaves the old sword on, the window that reaches it is cut there (the carry cut),
       and from it on the worn set (the engine's input) is the new one. The browser closed and the hunt viewed write the same rows. */
    const doors = {
      closed: { door: { mode: 'tick' }, before: [10000, 20000, 30000], after: [40000, 50000, 60000, 70000, 80000, 100000, 120000] },
      viewed: { door: { mode: 'settle', bucket: null, project: true, live: true }, before: [30000], after: [45678, 77777, 99999, 120000] },
    };
    const seen = {};
    await inTx(db, async () => {
      await pinNow(FROM);
      const h = await hunter(db, M, HERO(SWORD));
      await db.query('savepoint equip_paths');
      for (const [path, d] of Object.entries(doors)) {
        const door = d.door.mode === 'tick' ? { ...d.door, session: h.sid } : d.door;
        let ok = true;
        for (const t of d.before) {
          const r = await settleAt(door, h.from + t);
          if (!r || r.outcome !== 'paid') { problems.push(`${path}: the window to +${t} ms answered ${r && r.outcome}/${r && r.reason}`); ok = false; break; }
        }
        if (ok) {
          await pinNow(h.from + 30000);
          /* REFUSED: a bow for the sword (another weapon type), a take-off alone, the ammo slot; each moves nothing */
          const bow = await press({ weapon: 'practice_bow' });
          if (!bow || bow.error !== 'hunt_weapon_type' || bow.wears !== 'sword') problems.push(`${path}: a bow for the worn sword answered ${JSON.stringify(bow)}`);
          const off = await press({ body: null });
          if (!off || off.error !== 'hunt_take_off') problems.push(`${path}: taking the body off alone answered ${JSON.stringify(off)}`);
          if ((await held('practice_bow')) !== 1 || (await pend(h.sid)).length || canon(await worn()) !== canon(SWORD) || (await equipRows()).length) {
            problems.push(`${path}: a refused press moved something`);
          }
          const a = await press({ weapon: 'iron_sword', helmet: 'bronze_helm' });
          const lines = await pend(h.sid);
          const lands = lines.length ? Number(lines[0].at) : null;
          if (!a || a.ok !== true || !a.equipment || a.equipment.weapon !== 'practice_sword' || (a.inventory && (a.inventory.iron_sword || a.inventory.bronze_helm))
            || !a.hunt_equip || !Array.isArray(a.hunt_equip.pending) || a.hunt_equip.pending.length !== 2) {
            problems.push(`${path}: the press answered ${JSON.stringify(a).slice(0, 300)}`);
          }
          if (lines.length !== 2 || !(lands >= h.from + 30000 + 32000) || lines.some((l) => Number(l.at) !== lands)) {
            problems.push(`${path}: the pieces wait on ${JSON.stringify(lines)}, not two lines at the seed horizon (>= +62,000 ms)`);
          }
          /* EACH WINDOW AFTER THE PRESS: the engine input the tick reads at its instant (hunt-settle.js memberInput, the worn set as the
             server holds it) plays the OLD sword and no helm while it starts short of the landing, and stops there (carryStopMs); from the
             landing on it plays the new set. Then the window settles through the door. */
          let landed = false, readFrom = false;
          for (const t of d.after) {
            await pinNow(h.from + t);
            const plan = await M.HS.readHuntSettle({ exec, user: UID, slot: 0, grounds: groundsOf(M), atMs: h.from + t }, 'tick');
            if (plan && !plan.answer && plan.members[0]) {
              const e = plan.members[0].equipment || {};
              if (plan.fromMs < lands && (!(plan.toMs <= lands) || e.weapon !== 'practice_sword' || e.helmet)) {
                problems.push(`${path}: the window from ${plan.fromMs} (lands ${lands}) runs to ${plan.toMs} on ${JSON.stringify(e)}`);
              }
              if (plan.fromMs >= lands) {
                readFrom = true;
                if (e.weapon !== 'iron_sword' || e.helmet !== 'bronze_helm') problems.push(`${path}: the window from ${plan.fromMs}, past the landing, plays ${JSON.stringify(e)}`);
              }
            }
            const r = await settleAt(door, h.from + t);
            if (!r || r.outcome !== 'paid') { problems.push(`${path}: the window to +${t} ms answered ${r && r.outcome}/${r && r.reason}`); break; }
            const to = await settledTo(h.sid), w = await worn();
            if (to < lands && (w.weapon !== 'practice_sword' || w.helmet)) problems.push(`${path}: settled to ${to}, short of ${lands}, the hero wears ${JSON.stringify(w)}`);
            if (to >= lands) {
              if (w.weapon !== 'iron_sword' || w.helmet !== 'bronze_helm') problems.push(`${path}: settled to ${to}, past ${lands}, the hero wears ${JSON.stringify(w)}`);
              landed = true;
            }
          }
          if (!readFrom) problems.push(`${path}: CONTROL: no window was read from the landing on`);
          if (!landed) problems.push(`${path}: no window reached the landing at ${lands}`);
          const rows = await equipRows();
          if ((await pend(h.sid)).length || (await held('practice_sword')) !== 1 || (await held('iron_sword')) || (await held('bronze_helm'))
            || rows.map((r) => r.intent).join(',') !== 'hunt_equip,hunt_equip_land') {
            problems.push(`${path}: after the landing the bag holds ${JSON.stringify({ old: await held('practice_sword'), sword: await held('iron_sword'), helm: await held('bronze_helm') })}, journal ${JSON.stringify(rows)}`);
          }
          for (const id of ['practice_sword', 'iron_sword', 'bronze_helm']) if ((await units(id)) !== 1) problems.push(`${path}: ${await units(id)} ${id} held, worn or on the way, not 1`);
          seen[path] = { snap: await snapshot(db, h.sid), worn: await worn(), journal: rows.map((r) => r.ops) };
        }
        await db.query('rollback to savepoint equip_paths');
      }
    });
    if (seen.closed && seen.viewed && canon(seen.closed) !== canon(seen.viewed)) {
      problems.push(`a swap with the browser closed and with the hunt viewed wrote different rows ${firstDiff(canon(seen.closed), canon(seen.viewed))}`);
    }

    /* (2) A PRESS BETWEEN A SETTLE'S READ AND ITS COMMIT: the window was read on the old sword and commits after the press; it lands nothing
       (its end is short of the seed horizon) and the pieces stay on their way. One key twice moves once; a slot on its way takes no second piece. */
    await inTx(db, async () => {
      await pinNow(FROM);
      const h = await hunter(db, M, HERO(SWORD));
      await settleAt({ mode: 'tick', session: h.sid }, h.from + 10000);
      await pinNow(h.from + 20000);
      const plan = await M.HS.readHuntSettle({ exec, user: UID, slot: 0, grounds: groundsOf(M), atMs: h.from + 20000 }, 'tick');
      if (!plan || plan.answer) { problems.push(`race: the read answered ${JSON.stringify(plan && plan.answer)}`); return; }
      const p = await M.HS.proposeHuntSettle(plan, plan.toMs, 0);
      const key = idem();
      const a = await press({ weapon: 'iron_sword' }, key);
      const a2 = await press({ weapon: 'iron_sword' }, key);
      const again = await press({ weapon: 'iron_sword' });
      const res = await M.HS.commitHuntSettle(exec, { ...p.commit, project: null });
      if (!a || a.ok !== true || !a2 || a2.replayed !== true || !again || again.error !== 'equip_pending') {
        problems.push(`race: the press answered ${JSON.stringify(a && a.ok)} / one key twice ${JSON.stringify(a2 && a2.replayed)} / a second piece ${JSON.stringify(again && again.error)}`);
      }
      if (!res || res.ok !== true) problems.push(`race: the commit after the press answered ${JSON.stringify(res).slice(0, 200)}`);
      if ((await worn()).weapon !== 'practice_sword' || (await pend(h.sid)).length !== 1 || (await held('iron_sword')) !== 0) {
        problems.push(`race: the commit landed the sword early: worn ${JSON.stringify(await worn())}, ${(await pend(h.sid)).length} on the way`);
      }
      if ((await equipRows()).length !== 1) problems.push(`race: one key twice journalled ${(await equipRows()).length} presses`);
    });

    /* (3) AN END FIRST: the hunt ends (its stamina, inside the window) before the piece's seed horizon; the piece comes home to the bag whole */
    await inTx(db, async () => {
      await pinNow(FROM);
      const h = await hunter(db, M, { ...HERO(SWORD), stamina: 25000 });
      await settleAt({ mode: 'tick', session: h.sid }, h.from + 10000);
      await pinNow(h.from + 10000);
      const a = await press({ helmet: 'bronze_helm' });
      if (!a || a.ok !== true) { problems.push(`end first: the press answered ${JSON.stringify(a).slice(0, 200)}`); return; }
      await settleAt({ mode: 'tick', session: h.sid }, h.from + 30000);
      const s = await snapshot(db, h.sid);
      if (s.session.end_reason !== 'stamina') problems.push(`end first: CONTROL: the hunt did not end on stamina (${s.session.end_reason})`);
      if ((await pend(h.sid)).length || (await held('bronze_helm')) !== 1 || (await worn()).helmet || (await units('bronze_helm')) !== 1
        || (await equipRows()).map((r) => r.intent).join(',') !== 'hunt_equip,hunt_equip_return') {
        problems.push(`end first: the helm is ${JSON.stringify({ bag: await held('bronze_helm'), worn: (await worn()).helmet, on_way: (await pend(h.sid)).length })}, journal ${JSON.stringify(await equipRows())}`);
      }
      const late = await press({ helmet: 'bronze_helm' });
      if (!late || late.error !== 'no_hunt') problems.push(`a press after the end answered ${JSON.stringify(late)}`);
    });

    /* (4) THE BAG'S LINES SAY WHAT THE SERVER ANSWERS (src/shell/gear-gate.js huntSwapRefusal, the client's mirror of the hunt's rules): every
       case, on the real chain, the same code or both none. A third entry: the slots a Rare of the worn item is in (1716-plain-over-rare.sql). */
    const { huntSwapRefusal } = await import(pathToFileURL(join(ROOT, 'src', 'shell', 'gear-gate.js')).href);
    const CASES = [
      [SWORD, { weapon: 'practice_bow' }], [SWORD, { shield: 'practice_shield' }], [SWORD, { body: 'apprentice_body' }], [SWORD, { body: null }],
      [SWORD, { ammo: 'bronze_arrows' }], [SWORD, { helmet: 'bronze_helm' }], [SWORD, { weapon: 'iron_sword' }], [SWORD, { weapon: 'practice_sword' }],
      [{ weapon: 'practice_crossbow' }, { weapon: 'practice_bow' }], [{ weapon: 'practice_crossbow' }, { shield: 'practice_shield' }],
      [{ weapon: 'practice_sword', shield: 'practice_shield' }, { shield: 'bronze_rimmed_shield' }],
      [{ weapon: 'practice_sword', shield: 'practice_shield' }, { weapon: 'practice_hatchets', shield: null }],
      [{ weapon: 'practice_sword', shield: 'practice_shield' }, { shield: 'practice_spellbook' }],
      [{ weapon: 'practice_staff' }, { weapon: 'practice_wand' }],
      [{ weapon: 'practice_wand', shield: 'practice_spellbook' }, { shield: 'bronze_rimmed_shield' }],
      [{ weapon: 'practice_wand', body: 'apprentice_body' }, { body: 'bronze_platebody' }],
      [SWORD, { weapon: 'practice_sword' }, ['weapon']], [SWORD, { weapon: 'practice_bow' }, ['weapon']],
    ];
    for (const [set, ops, rares = []] of CASES) {
      await inTx(db, async () => {
        await pinNow(FROM);
        await hunter(db, M, HERO(set, { inv: { ...BAG, bronze_platebody: 1, practice_sword: 1 } }));
        for (const k of rares) await db.query(`insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, hunt_id, step, depth, instance_id, kill_unit, at_ms,
          worn_slot, worn_equip_slot, worn_at) values ($1, 0, $2, $3, 5, 'rare', '[{"id":"x","rank":1}]'::jsonb, 'mill_cellar', 0, 1, gen_random_uuid(), 0, 1, 0, $3, now())`, [UID, set[k], k]);
        const server = await press(ops);
        const client = huntSwapRefusal(set, ops, [], rares);
        const code = server && server.ok === true ? null : server && server.error;
        if (code !== (client ? client.error : null)) problems.push(`parity: ${JSON.stringify(set)}${rares.length ? ' (Rare)' : ''} + ${JSON.stringify(ops)}: the server ${JSON.stringify(code)}, the bag's line ${JSON.stringify(client)}`);
      });
    }
    if (!CASES.some(([s, o, r]) => huntSwapRefusal(s, o, [], r) === null) || !CASES.some(([s, o, r]) => huntSwapRefusal(s, o, [], r) !== null)) problems.push('parity: CONTROL: the cases are all one verdict');
    return problems;
  },
  /* HUNT-EQUIP-SEC (Security review of S-83, lane/sec-hunt-equip, 2026-12-06; 1175-hunt-equip.sql): WHAT THE RULES PROTECT, MEASURED ON IT.
     (1) A DEATH THE SEEDS SHOWED IS NOT DODGED BY GEAR (CLAUDE.md §6): CARRY-HORIZON's dying Bold Level 5 (seed 3000) puts on a whole bronze
     plate set (six heavy pieces into empty slots) 8 s and 2 s before its death D, the browser closed and the hunt viewed: it still dies at D,
     the plate never goes on and the six come home whole (hunt_equip, hunt_equip_return). CONTROL, so the plate matters: the same set worn
     from that instant (written by the fixture) and the hero lives past D. (2) A WORN RARE REPLACED IN A HUNT: a Trait piece (a Rare on a
     bronze helm) worn in the helmet slot, an iron helm pressed over it: at the landing the Rare goes back to the account's free pieces, its
     base never reaches the bag (hr_apply's PIECE-VERBS rule, 1072) and no unit is made. A plain bronze helm over it is the same swap
     (1716-plain-over-rare.sql: the press compared names and answered no_change).
     (3) THE RULES READ THE PIECES ON THEIR WAY: a two-handed weapon on its way takes no shield after it (two_handed), so no landing order can
     leave one with an off-hand. A bow for a crossbow was the catalogue's one such swap; each fires its own ammo now (1956-crossbow-bolts-only.sql),
     so it is refused, and the worn hammer's one hand is planted here. */
  'HUNT-EQUIP-SEC': async (db, M) => {
    const problems = [];
    const FROM = Date.UTC(2026, 9, 29, 12, 0, 0);
    const pinNow = (ms) => db.query(`select set_config('hr.test_now', $1, true)`, [new Date(ms).toISOString()]);
    const exec = makeExec(db);
    const press = async (ops) => {
      await asUser(db, UID);
      try { return await one(db, 'select public.hr_hunt_equip(0, $1::jsonb, $2::uuid)', [JSON.stringify(ops), idem()]); }
      finally { await db.query(`select set_config('request.jwt.claim.sub', '', true)`); }
    };
    const worn = async () => (await one(db, `select coalesce(jsonb_object_agg(equip_slot, item_id), '{}'::jsonb) from public.player_equipment where user_id = $1 and slot = 0`, [UID])) || {};
    const units = async (id) => Number(await one(db, `select (select coalesce(sum(qty), 0) from public.player_inventory where user_id = $1 and slot = 0 and item_id = $2)
        + (select count(*) from public.player_equipment where user_id = $1 and slot = 0 and item_id = $2)
        + (select count(*) from public.hunt_equip_pending where user_id = $1 and slot = 0 and item_id = $2)`, [UID, id]));
    const journal = async () => (await q(db, `select intent from public.player_ledger where user_id = $1 and kind = 'equip' order by id`, [UID])).map((r) => r.intent).join(',');

    /* (1) THE SEEN DEATH */
    const SEED = 4000;   // (3000 until 2026-12-23: there the hero now lives past the two minutes)
    const eat = (id) => ({ action: { type: 'consume', id }, conditions: [{ metric: 'self_hp_pct', op: 'lt', value: 70 }], join: 'and' });
    const PLATE = { helmet: 'bronze_helm', body: 'bronze_platebody', pants: 'bronze_platelegs', boots: 'bronze_boots', gloves: 'bronze_gauntlets', belt: 'bronze_belt' };
    const DYING = { deadly: true, level: 5, fromMs: FROM, gold: 1000000, inv: { cooked_shark: 200, ...Object.fromEntries(Object.values(PLATE).map((i) => [i, 1])) }, bag: [],
      options: { stance: 'balanced', supply_source: 'mine', on_empty: 'switch', gold_floor: 0, slots: [eat('cooked_shark'), eat('salted_shrimp')] } };   // Balanced: on a tank's default (Defensive, 1621) it lives
    const DOORS = { closed: { mode: 'tick' }, viewed: { mode: 'settle', bucket: null, project: true, live: true } };
    const cutsOf = (door, a, b) => {
      const o = [];
      if (door === 'closed') { for (let t = Math.ceil((a + 1) / 2000) * 2000; t <= b; t += 2000) o.push(t); return o; }
      for (let t = a + 15731; t < b; t += 15731) o.push(t);
      o.push(b);
      return o;
    };
    const preOf = (door, p) => (door === 'closed' ? cutsOf('closed', 0, p - 1) : p > 15500 ? [15500] : []);
    /* how: null (no press), 'press' (hr_hunt_equip), 'worn' (the fixture writes the plate on at that instant: the counterfactual) */
    const play = (door, at, how) => inTx(db, async () => {
      await db.query(`select setval('public.hr_test_uuid_seq', $1::bigint, false)`, [SEED]);
      await pinNow(FROM);
      const h = await hunter(db, M, DYING);
      const d = door === 'closed' ? { ...DOORS.closed, session: h.sid } : DOORS.viewed;
      const settleAt = async (t) => { await pinNow(h.from + t); return M.HS.settleHunt({ exec, user: UID, slot: 0, grounds: groundsOf(M), atMs: h.from + t, ...d }); };
      for (const t of preOf(door, at === null ? 12000 : at)) await settleAt(t);
      let r = null;
      if (how === 'press') { await pinNow(h.from + at); r = await press(PLATE); }
      if (how === 'worn') {
        for (const [k, v] of Object.entries(PLATE)) {
          await db.query('insert into public.player_equipment (user_id, slot, equip_slot, item_id) values ($1, 0, $2, $3) on conflict (user_id, slot, equip_slot) do update set item_id = excluded.item_id', [UID, k, v]);
          await db.query('delete from public.player_inventory where user_id = $1 and slot = 0 and item_id = $2', [UID, v]);
        }
      }
      const last = preOf(door, at === null ? 12000 : at);
      for (const t of cutsOf(door, at === null ? (last.length ? last[last.length - 1] : 0) : at, 120000)) {
        if ((await one(db, 'select ended_at from public.hunt_sessions where id = $1', [h.sid]))) break;
        await settleAt(t);
      }
      const death = await one(db, `select floor(extract(epoch from at) * 1000)::bigint from public.hunt_session_events where session_id = $1 and type = 'death' order by id limit 1`, [h.sid]);
      const plate = {};
      for (const id of Object.values(PLATE)) plate[id] = await units(id);
      return { death: death == null ? null : Number(death) - h.from, end: await one(db, 'select end_reason from public.hunt_sessions where id = $1', [h.sid]),
        ok: r ? r.ok === true : null, err: r && r.error, worn: await worn(), whole: Object.values(plate).every((n) => n === 1), journal: await journal() };
    });
    for (const door of ['closed', 'viewed']) {
      const control = await play(door, null, null);
      if (control.end !== 'died' || control.death === null) { problems.push(`dodge ${door}: CONTROL: the hero did not die (${JSON.stringify(control)})`); continue; }
      const D = control.death;
      if (door === 'closed') {
        const cf = await play(door, D - 8000, 'worn');
        if (cf.death !== null && cf.death <= D) problems.push(`dodge: CONTROL: the plate worn from +${D - 8000} ms did not change the death at +${D} ms (${JSON.stringify(cf)}): the arm proves nothing`);
      }
      for (const lead of [8000, 2000]) {
        const r = await play(door, D - lead, 'press');
        const where = `dodge ${door}, the plate pressed ${lead / 1000} s before the death`;
        if (r.ok !== true) { problems.push(`${where}: the press answered ${r.err}`); continue; }
        if (r.death !== D || r.end !== 'died') problems.push(`${where}: it dodged a death the seeds showed: died ${r.death === null ? 'never' : 'at +' + r.death + ' ms'}, ended ${r.end} (control +${D} ms)`);
        if (r.worn.body === 'bronze_platebody' || !r.whole || r.journal !== 'hunt_equip,hunt_equip_return') problems.push(`${where}: the plate did not come home whole (worn ${JSON.stringify(r.worn)}, journal ${r.journal})`);
      }
    }

    /* (2) A WORN RARE, REPLACED: by another helm, and by a plain one of its own base */
    for (const over of ['iron_helm', 'bronze_helm']) await inTx(db, async () => {
      const rare = 'rare under ' + over;
      await pinNow(FROM);
      let pid = null;
      const h = await hunter(db, M, { ...STRONG, minutesAgo: undefined, fromMs: FROM, inv: { cooked_shrimp: 60, bronze_helm: 1, iron_helm: 1 }, beforeEnter: async () => {
        await db.query('delete from public.player_equipment where user_id = $1 and slot = 0', [UID]);
        for (const [k, v] of Object.entries({ weapon: 'practice_sword', body: 'bronze_platebody', helmet: 'bronze_helm' })) {
          await db.query('insert into public.player_equipment (user_id, slot, equip_slot, item_id) values ($1, 0, $2, $3)', [UID, k, v]);
        }
        pid = await one(db, `insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, hunt_id, step, depth, instance_id, kill_unit, at_ms,
                                worn_slot, worn_equip_slot, worn_at)
             values ($1, 0, 'bronze_helm', 'helmet', 5, 'rare', '[{"id":"x","rank":1}]'::jsonb, 'mill_cellar', 0, 1, gen_random_uuid(), 0, 1, 0, 'helmet', now()) returning id`, [UID]);
      } });
      await pinNow(h.from + 10000);
      await M.HS.settleHunt({ exec, user: UID, slot: 0, grounds: groundsOf(M), atMs: h.from + 10000, mode: 'tick', session: h.sid });
      await pinNow(h.from + 12000);
      const a = await press({ helmet: over });
      if (!a || a.ok !== true) { problems.push(`${rare}: the press answered ${JSON.stringify(a && a.error)}`); return; }
      if ((await q(db, 'select 1 from public.player_inventory where user_id = $1 and slot = 0 and item_id = $2', [UID, over])).length) problems.push(`${rare}: the helm on its way is still in the bag`);
      for (const t of [30000, 50000, 70000]) {
        await pinNow(h.from + t);
        await M.HS.settleHunt({ exec, user: UID, slot: 0, grounds: groundsOf(M), atMs: h.from + t, mode: 'tick', session: h.sid });
      }
      const piece = (await q(db, 'select worn_slot, worn_equip_slot, base from public.trait_pieces where id = $1', [pid]))[0];
      if ((await worn()).helmet !== over) problems.push(`${rare}: the helm never went on (${JSON.stringify(await worn())})`);
      if (!piece || piece.worn_slot !== null || piece.worn_equip_slot !== null) problems.push(`${rare}: the replaced Rare is still worn (${JSON.stringify(piece)}): its Traits would play on another piece`);
      if ((await units('bronze_helm')) !== 1) problems.push(`${rare}: ${await units('bronze_helm')} plain bronze helms held, worn or on their way, not the 1 the bag began with: the Rare's base reached the bag`);
      if ((await units('iron_helm')) !== 1) problems.push(`${rare}: ${await units('iron_helm')} iron helms, not 1`);
      const land = await one(db, `select meta->'ops'->0 from public.player_ledger where user_id = $1 and kind = 'equip' and intent = 'hunt_equip_land'`, [UID]);
      if (!land || land.piece !== pid || land.was !== 'bronze_helm') problems.push(`${rare}: the landing's journal does not name the Rare it took off (${JSON.stringify(land)})`);
    });

    /* (3) THE PIECES ON THEIR WAY: a two-handed hammer on its way, then a shield. Every hammer in the catalogue is two-handed, so the worn one is
       planted one-handed: with both two-handed the shield is refused off the worn one, and the arm says nothing of the piece on its way. */
    await inTx(db, async () => {
      await pinNow(FROM);
      const h = await hunter(db, M, { ...STRONG, level: 45, minutesAgo: undefined, fromMs: FROM, inv: { cooked_shrimp: 60, practice_club: 1, practice_bow: 1, practice_shield: 1 }, beforeEnter: async () => {
        await db.query('delete from public.player_equipment where user_id = $1 and slot = 0', [UID]);
        await db.query("update public.hr_items set two_handed = false where item_id = 'rat_stick'");
        for (const [k, v] of Object.entries({ weapon: 'rat_stick', body: 'bronze_platebody' })) {
          await db.query('insert into public.player_equipment (user_id, slot, equip_slot, item_id) values ($1, 0, $2, $3)', [UID, k, v]);
        }
      } });
      await pinNow(h.from + 12000);
      const bow = await press({ weapon: 'practice_bow' });
      if (!bow || bow.error !== 'hunt_weapon_type') problems.push(`on their way: a bow for a hammer mid-hunt answered ${JSON.stringify(bow && (bow.error || bow.ok))}`);
      const club = await press({ weapon: 'practice_club' });
      if (!club || club.ok !== true) { problems.push(`on their way: CONTROL: a two-handed hammer for a one-handed one answered ${JSON.stringify(club && club.error)}`); return; }
      const shield = await press({ shield: 'practice_shield' });
      if (!shield || shield.error !== 'two_handed') problems.push(`on their way: a shield after a two-handed hammer on its way answered ${JSON.stringify(shield && (shield.error || shield.ok))}`);
    });
    return problems;
  },
  /* HUNT-EQUIP-RARE (1490-hunt-equip-pieces.sql; Tyler 2026-12-21: "you cant equip rares in combat" goes): a Rare over its own plain base and a
     Signature into an empty slot, pressed at +30 s, both doors. */
  'HUNT-EQUIP-RARE': async (db, M) => {
    const problems = [];
    const FROM = Date.UTC(2026, 9, 29, 12, 0, 0), exec = makeExec(db);
    const pinNow = (ms) => db.query(`select set_config('hr.test_now', $1, true)`, [new Date(ms).toISOString()]);
    const TRAIT = await one(db, 'select trait_id from public.hr_piece_traits order by n limit 1'), SIG = await one(db, 'select signature_id from public.hr_piece_signatures order by 1 limit 1');
    const press = async (ops) => {
      await asUser(db, UID);
      try { return await one(db, 'select public.hr_hunt_equip(0, $1::jsonb, $2::uuid)', [JSON.stringify(ops), idem()]); }
      finally { await db.query(`select set_config('request.jwt.claim.sub', '', true)`); }
    };
    const mint = (base, slot, rarity, traits, signature, unit) => one(db, `insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, signature,
        hunt_id, step, depth, instance_id, kill_unit, at_ms) values ($1, 0, $2, $3, 5, $4, $5::jsonb, $6, 'mill_cellar', 0, 1, gen_random_uuid(), $7, 1) returning id`,
    [UID, base, slot, rarity, JSON.stringify(traits), signature, unit]);
    const doors = { closed: { mode: 'tick' }, viewed: { mode: 'settle', bucket: null, project: true, live: true } };
    const cuts = { closed: [40000, 50000, 60000, 70000, 80000, 90000], viewed: [45678, 77777, 90000] };
    for (const [path, d] of Object.entries(doors)) {
      for (const early of [false, true]) {
        await inTx(db, async () => {
          const where = path + (early ? ', the hunt ending first' : '');
          await pinNow(FROM);
          await db.query("update public.hr_flags set enabled = true where key = any (array['trait_pieces', 'signatures'])");
          const ids = {};
          const h = await hunter(db, M, { ...STRONG, minutesAgo: undefined, fromMs: FROM, inv: { cooked_shrimp: 60 }, ...(early ? { stamina: 40000 } : {}), beforeEnter: async () => {
            await db.query('delete from public.player_equipment where user_id = $1 and slot = 0', [UID]);
            for (const [k, v] of Object.entries({ weapon: 'practice_sword', helmet: 'bronze_helm' })) await db.query('insert into public.player_equipment (user_id, slot, equip_slot, item_id) values ($1, 0, $2, $3)', [UID, k, v]);
            ids.helmet = await mint('bronze_helm', 'helmet', 'rare', [{ id: TRAIT, rank: 1 }], null, 0);
            ids.body = await mint('bronze_platebody', 'body', 'signature', [], SIG, 1);
          } });
          const door = path === 'closed' ? { ...d, session: h.sid } : d;
          const settle = async (t) => { await pinNow(h.from + t); return M.HS.settleHunt({ exec, user: UID, slot: 0, grounds: groundsOf(M), atMs: h.from + t, ...door }); };
          const rows = async () => Object.fromEntries((await q(db, 'select id, escrow, worn_slot, worn_equip_slot from public.trait_pieces where user_id = $1', [UID])).map((r) => [r.id, r]));
          await settle(30000);
          const a = await press({ helmet: { piece: ids.helmet }, body: { piece: ids.body } });
          const held = await rows(), pending = (a && a.hunt_equip && a.hunt_equip.pending) || [];
          if (!a || a.ok !== true || pending.length !== 2 || !pending.every((p) => p.piece === ids[p.equip_slot])) { problems.push(`${where}: the press answered ${JSON.stringify(a).slice(0, 300)}`); return; }
          if (Object.values(held).some((r) => r.escrow !== 'hunt_equip' || r.worn_slot !== null)) problems.push(`${where}: a piece on its way is not held: ${JSON.stringify(held)}`);
          const lands = Number(pending[0].lands_at_ms);
          if (!(lands >= h.from + 62000)) problems.push(`${where}: the pieces land at +${lands - h.from} ms, inside the 32 s of seeds shown`);
          let played = false;
          for (const t of cuts[path]) {
            await pinNow(h.from + t);
            const plan = await M.HS.readHuntSettle({ exec, user: UID, slot: 0, grounds: groundsOf(M), atMs: h.from + t }, 'tick');
            const m = plan && !plan.answer && plan.members[0];
            if (m) {
              const on = JSON.stringify([m._wornTraits, m._wornSignature]), want = JSON.stringify(plan.fromMs >= lands ? [[{ id: TRAIT, rank: 1 }], SIG] : [null, null]);
              if (on !== want || (plan.fromMs < lands && plan.toMs > lands)) problems.push(`${where}: the window +${plan.fromMs - h.from} to +${plan.toMs - h.from} (lands +${lands - h.from}) plays ${on}`);
              if (plan.fromMs >= lands) played = true;
            }
            await settle(t);
          }
          const end = await rows(), bag = Number(await one(db, "select coalesce(sum(qty), 0) from public.player_inventory where user_id = $1 and item_id in ('bronze_helm', 'bronze_platebody')", [UID]));
          const read = JSON.stringify({ end, bag });
          if (early) {
            if (!(await one(db, 'select ended_at from public.hunt_sessions where id = $1', [h.sid]))) problems.push(`${where}: CONTROL: the hunt did not end`);
            if (bag !== 0 || Object.values(end).some((r) => r.escrow !== null || r.worn_slot !== null)) problems.push(`${where}: the pieces did not come home free ${read}`);
          } else {
            if (!played) problems.push(`${where}: CONTROL: no window was read from the landing on`);
            if (bag !== 1 || ['helmet', 'body'].some((k) => end[ids[k]].worn_slot !== 0 || end[ids[k]].worn_equip_slot !== k || end[ids[k]].escrow !== null)) problems.push(`${where}: after the landing ${read}`);
          }
        });
      }
    }
    return problems;
  },
  /* CARRY-HORIZON (1129-carry-horizon.sql; Security review 2026-12-04 part C, C-1, from part-c-probes/p06-carry-dodge.mjs): A DEATH THE
     VIEWER'S SEEDS SHOWED CANNOT BE DODGED BY A CARRY (CLAUDE.md §6). A Bold Level 5 hero on the deadly ground whose bar eats its own Cooked
     Shark first and the store's Salted Shrimp behind it, none packed: the store's food cannot keep up and it dies at D (CONTROL: twice on one
     set of dice, the same D on both doors). The SAME hunt on the SAME dice, the browser closed (the tick's 2 s windows) and the hunt viewed
     (a player's irregular asks): settled short of D, 40 Cooked Shark carried in 2 s before D (inside the 32 s of seeds every answer shows and
     the 20 s slack). It still dies at D and ends `died`, eats none of the carried shark, and the 40 come home whole; the carry was due at the
     seed horizon, past D. (Before the fix the carried shark played from the window's start and the hero lived to the span's end.) */
  'CARRY-HORIZON': async (db, M) => {
    const problems = [];
    const FROM = Date.UTC(2026, 9, 29, 12, 0, 0);
    const SEED = 4000;   // p06's dying control on this ground, Level 5 (3000 until 2026-12-23: there Stand Fast now keeps the hero alive)
    const pinNow = (ms) => db.query(`select set_config('hr.test_now', $1, true)`, [new Date(ms).toISOString()]);
    const exec = makeExec(db);
    const eat = (id) => ({ action: { type: 'consume', id }, conditions: [{ metric: 'self_hp_pct', op: 'lt', value: 70 }], join: 'and' });
    const HERO = { deadly: true, level: 5, fromMs: FROM, gold: 1000000, inv: { cooked_shark: 200 }, bag: [],
      options: { stance: 'balanced', supply_source: 'mine', on_empty: 'switch', gold_floor: 0, slots: [eat('cooked_shark'), eat('salted_shrimp')] } };   // Balanced: on a tank's default (Defensive, 1621) it lives
    const DOORS = { closed: { mode: 'tick' }, viewed: { mode: 'settle', bucket: null, project: true, live: true } };
    const SPAN = 120000;
    /* the closed door's windows: every 2 s; the viewed door's: a player's irregular asks, each past the 15 s floor */
    const cutsOf = (door, a, b) => {
      const o = [];
      if (door === 'closed') { for (let t = Math.ceil((a + 1) / 2000) * 2000; t <= b; t += 2000) o.push(t); return o; }
      for (let t = a + 15731; t < b; t += 15731) o.push(t);
      o.push(b);
      return o;
    };
    const play = (door, pre, press) => inTx(db, async () => {
      await db.query(`select setval('public.hr_test_uuid_seq', $1::bigint, false)`, [SEED]);
      await pinNow(FROM);
      const h = await hunter(db, M, HERO);
      const d = door === 'closed' ? { ...DOORS.closed, session: h.sid } : DOORS.viewed;
      const ended = async () => (await q(db, 'select ended_at, end_reason from public.hunt_sessions where id = $1', [h.sid]))[0];
      const settleAt = async (t) => {
        await pinNow(h.from + t);
        return M.HS.settleHunt({ exec, user: UID, slot: 0, grounds: groundsOf(M), atMs: h.from + t, ...d });
      };
      for (const t of pre) await settleAt(t);
      let carried = null;
      if (press !== null) {
        await pinNow(h.from + press);
        await asUser(db, UID);
        try { carried = await one(db, `select public.hr_hunt_restock(0, 'cooked_shark', 40, $1::uuid)`, [idem()]); }
        finally { await db.query(`select set_config('request.jwt.claim.sub', '', true)`); }
      }
      for (const t of cutsOf(door, press === null ? (pre.length ? pre[pre.length - 1] : 0) : press, SPAN)) {
        if ((await ended()).ended_at) break;
        await settleAt(t);
      }
      const death = await one(db, `select floor(extract(epoch from at) * 1000)::bigint from public.hunt_session_events where session_id = $1 and type = 'death' order by id limit 1`, [h.sid]);
      const e = await ended();
      return { death: death == null ? null : Number(death) - h.from, end: e.end_reason, carried,
        landsAt: carried && carried.lands_at ? Date.parse(carried.lands_at) - h.from : null,
        eaten: Number(await one(db, `select coalesce(sum((meta->'items'->>'cooked_shark')::int), 0)::int from public.player_ledger where session_id = $1 and intent = 'supply_own'`, [h.sid])),
        /* the bag's and what the end sent on to Storage (1970) */
        home: Number(await one(db, `select (coalesce((select qty from public.player_inventory where user_id = $1 and slot = 0 and item_id = 'cooked_shark'), 0)
          + coalesce((select qty from public.account_bank where user_id = $1 and item_id = 'cooked_shark'), 0))::int`, [UID])),
        pending: Number(await one(db, 'select count(*)::int from public.hunt_bag_pending where session_id = $1', [h.sid])) };
    });
    /* the pre-press windows of a press at p: closed, every 2 s cut before it; viewed, an ask past the floor and one every 15.7 s while
       the press is past it (since lane/engine-movement the hero meets the corridor's ghoul, on its way, first, and dies at +43.6 s, so
       one ask at 15.5 s left its presses 20 s and more past the last window) */
    const preOf = (door, p) => {
      if (door === 'closed') return cutsOf('closed', 0, p - 1);
      const asks = [];
      for (let t = 15500; t < p; t += 15731) asks.push(t);
      return asks;
    };
    let D = null;
    for (const door of ['closed', 'viewed']) {
      const control = await play(door, preOf(door, 12000), null);
      const again = await play(door, preOf(door, 12000), null);
      if (control.end !== 'died' || control.death === null) { problems.push(`${door}: CONTROL: the hero did not die (${JSON.stringify(control)})`); continue; }
      if (again.death !== control.death) problems.push(`${door}: CONTROL: the same dice died at +${again.death} ms, not +${control.death} ms`);
      if (D === null) D = control.death;
      else if (control.death !== D) problems.push(`viewed: CONTROL: the hunt viewed died at +${control.death} ms, the browser closed at +${D} ms`);
      /* two presses: 2 s before the death (p06's), and 8 s before it (a window lands before the death on the closed door, so a carry
         that landed at the next commit instead of at its horizon would be eaten) */
      for (const lead of [2000, 8000]) {
        const press = control.death - lead;
        const pre = preOf(door, press);
        const last = pre.length ? pre[pre.length - 1] : 0;
        if (!(press > last && press - last <= 20000)) { problems.push(`${door}: HARNESS: the press at +${press} ms is not inside the carry's slack after +${last} ms`); continue; }
        const dodge = await play(door, pre, press);
        const at = `${door}, a carry ${lead / 1000} s before the death`;
        if (!dodge.carried || dodge.carried.ok !== true) { problems.push(`${at}: the carry answered ${JSON.stringify(dodge.carried)}`); continue; }
        if (dodge.death !== control.death || dodge.end !== 'died') {
          problems.push(`${at}: it dodged a death the seeds showed: died at ${dodge.death === null ? 'never' : '+' + dodge.death + ' ms'}, ended ${dodge.end} (control: +${control.death} ms)`);
        }
        if (!(dodge.landsAt >= press + 32000)) problems.push(`${at}: it lands at +${dodge.landsAt} ms, inside the 32 s of seeds shown after the press at +${press} ms`);
        if (dodge.eaten !== 0) problems.push(`${at}: the hero ate ${dodge.eaten} of the carried shark before it landed`);
        if (dodge.home !== 200 || dodge.pending !== 0) problems.push(`${at}: it did not come home whole at the death (${dodge.home} shark in the bag, ${dodge.pending} lines on their way)`);
      }
    }
    return problems;
  },
  /* RUNE-TRUTH (2027-02-21-hunt-carry-in.sql; §6): the server's `usable` on a rune spell, measured against what the real
     engine does with the same hero in the next windows. One bar slot naming the spell, no store rune behind it. */
  'RUNE-TRUTH': async (db, M) => {
    const problems = [];
    const FROM = Date.UTC(2026, 9, 29, 12, 0, 0);
    const pinNow = (ms) => db.query(`select set_config('hr.test_now', $1, true)`, [new Date(ms).toISOString()]);
    const exec = makeExec(db);
    const spell = (id) => ({ action: { type: 'ability', id }, conditions: [], join: 'and' });
    const slot0 = async () => (await one(db, 'select public.hr_hunt_settings_view($1::uuid, 0) v', [UID])).slots[0];
    const said = (x) => JSON.stringify({ usable: x && x.usable, why: x && x.why });
    /* what the engine spent, from the journal (a hunt that ended gave the rest of the line back) */
    const burnt = (sid, item) => one(db, "select coalesce(sum((meta->'items'->>$2)::int), 0)::int from public.player_ledger where session_id = $1 and intent = 'supply_own'", [sid, item]);
    const doors = { closed: { mode: 'tick' }, viewed: { mode: 'settle', bucket: null, project: true, live: true } };
    const cutsOf = { closed: [30000, 60000, 90000, 120000], viewed: [17345, 41111, 77777, 120000] };
    const settle = async (path, h, cuts, base = h.from) => {
      for (const t of cuts) {
        await pinNow(base + t);
        const door = path === 'closed' ? { ...doors.closed, session: h.sid } : doors.viewed;
        const r = await M.HS.settleHunt({ exec, user: UID, slot: 0, grounds: groundsOf(M), atMs: base + t, ...door });
        /* the window before it ended the hunt (a weak hero, its stop on empty): nothing more to settle */
        if (r && r.outcome === 'none' && r.reason === 'no_hunt') return true;
        if (!r || r.outcome !== 'paid') { problems.push(`${path}: the window to +${t} ms answered ${r && r.outcome}/${r && r.reason} ${JSON.stringify(r && r.body).slice(0, 200)}`); return false; }
      }
      return true;
    };
    const MAGE = { fromMs: FROM, gold: 100000, level: 20, options: { supply_source: 'mine', on_empty: 'end', gold_floor: 0, slots: [spell('fireball')] },
      beforeEnter: () => admin(db, UID, { equip: { weapon: 'practice_wand', shield: null, ammo: null } }) };

    /* (1) THE FALSE STRIKE: Enter packed every Fire rune, the backpack holds none: the slot reads ready, and the engine spends them. */
    const seen = {};
    await inTx(db, async () => {
      await pinNow(FROM);
      const h = await hunter(db, M, { ...MAGE, inv: { chalked_fire_rune: 200, practice_wand: 1 }, bag: [{ item: 'chalked_fire_rune', qty: 200 }] });
      await db.query('savepoint rune_paths');
      for (const path of Object.keys(doors)) {
        const held = await one(db, `select coalesce((select qty from public.player_inventory where user_id = $1 and slot = 0 and item_id = 'chalked_fire_rune'), 0)::int`, [UID]);
        if (held !== 0) problems.push(`${path}: CONTROL: Enter left ${held} runes in the backpack`);
        const v0 = await slot0();
        if (v0.usable !== true || v0.why) problems.push(`${path}: runes in the hunt bag, none in the backpack, read ${said(v0)} (the false strike)`);
        if (await settle(path, h, cutsOf[path])) {
          const n = await burnt(h.sid, 'chalked_fire_rune');
          if (!(n > 0)) problems.push(`${path}: the slot read ready and the engine spent no rune`);
          const v1 = await slot0();
          if (v1.usable !== true) problems.push(`${path}: after ${n} casts with stock left the slot reads ${said(v1)}`);
          seen[path] = await snapshot(db, h.sid);
        }
        await db.query('rollback to savepoint rune_paths');
      }
    });
    if (seen.closed && seen.viewed && canon(seen.closed) !== canon(seen.viewed)) {
      problems.push(`the false-strike hunt, browser closed vs viewed, wrote different rows ${firstDiff(canon(seen.closed), canon(seen.viewed))}`);
    }

    /* (2) THE REVERSE LIE: runes that reached the backpack mid-hunt: the slot reads struck and the engine casts nothing, until a carry brings them; then both flip. */
    const seen2 = {};
    await inTx(db, async () => {
      await pinNow(FROM);
      const h = await hunter(db, M, { ...MAGE, inv: { chalked_fire_rune: 200, practice_wand: 1 }, bag: [] });
      await db.query('savepoint rune_paths2');
      for (const path of Object.keys(doors)) {
        const v0 = await slot0();
        if (v0.usable !== false || v0.why) problems.push(`${path}: runes only in the backpack mid-hunt read ${said(v0)}`);
        if (await settle(path, h, [30000, 60000])) {
          if (await burnt(h.sid, 'chalked_fire_rune')) problems.push(`${path}: the engine cast from runes the hunt does not carry`);
          await asUser(db, UID);
          const c = await one(db, `select public.hr_hunt_restock(0, 'chalked_fire_rune', 150, $1::uuid)`, [idem()]);
          await db.query(`select set_config('request.jwt.claim.sub', '', true)`);
          if (!c || c.ok !== true) problems.push(`${path}: the carry answered ${JSON.stringify(c)}`);
          const v1 = await slot0();
          /* CARRY-HORIZON (1129-carry-horizon.sql): the runes are on their way until the seed horizon and the engine casts none before it,
             so the slot still reads struck; once a settle has landed them it reads ready (the truth either side of the landing) */
          if (v1.usable !== false) problems.push(`${path}: the carry is on its way and the slot already reads ${said(v1)}`);
          if (await settle(path, h, [90000, 120000, 150000])) {
            if (!(await burnt(h.sid, 'chalked_fire_rune') > 0)) problems.push(`${path}: the carried runes were not cast`);
            const v2 = await slot0();
            if (v2.usable !== true) problems.push(`${path}: after the carry landed the slot reads ${said(v2)}`);
            seen2[path] = await snapshot(db, h.sid);
          }
        }
        await db.query('rollback to savepoint rune_paths2');
      }
    });
    if (seen2.closed && seen2.viewed && canon(seen2.closed) !== canon(seen2.viewed)) {
      problems.push(`the carried-rune hunt, browser closed vs viewed, wrote different rows ${firstDiff(canon(seen2.closed), canon(seen2.viewed))}`);
    }

    /* (3) THE VERSION: a tier above the hero's level in the SPELL'S skill casts nothing and says why, in town and hunting; a
       higher tier it has unlocked (no Chalked one held) casts. A weapon ability levels on its weapon's skill, never Magic. */
    const version = async (name, o, item, want) => {
      await inTx(db, async () => {
        await pinNow(FROM);
        let town = null;
        const h = await hunter(db, M, { ...o, inv: { [item]: 200, ...o.kit }, bag: [{ item, qty: 200 }],
          beforeEnter: async () => { await o.beforeEnter(); town = await slot0(); } });
        const v = await slot0();
        const ok = (x) => (want === 'casts' ? x.usable === true && !x.why : x.usable === false && x.why === 'rune_level');
        if (!ok(town)) problems.push(`${name}: in town the slot reads ${said(town)}, want ${want}`);
        if (!ok(v)) problems.push(`${name}: hunting the slot reads ${said(v)}, want ${want}`);
        if (await settle('closed', h, [30000, 60000, 90000, 120000])) {
          const n = await burnt(h.sid, item);
          if (want === 'casts' && !(n > 0)) problems.push(`${name}: the slot reads ready and the engine cast no ${item}`);
          if (want !== 'casts' && n !== 0) problems.push(`${name}: the slot is struck and the engine cast ${n} ${item}`);
        }
      });
    };
    const noLevel = { level: undefined };
    /* (Magic 1, a body that lives through two minutes of the fixture's monsters.) */
    await version('Magic 1 with Graven Fire', { ...MAGE, ...noLevel, skillsXp: { defense: M.XP.skillXpForLevel('defense', 40) }, kit: { practice_wand: 1 } }, 'graven_fire_rune', 'rune_level');
    await version('Magic 20 with Scored Fire, no Chalked', { ...MAGE, kit: { practice_wand: 1 } }, 'scored_fire_rune', 'casts');
    const xpAt = (skill, lv) => ({ [skill]: M.XP.skillXpForLevel(skill, lv) });
    const BLADE = { fromMs: FROM, gold: 100000, options: { supply_source: 'mine', on_empty: 'end', gold_floor: 0, slots: [spell('flame_strike')] },
      kit: { practice_sword: 1 }, beforeEnter: () => admin(db, UID, { equip: { weapon: 'practice_sword', shield: null, ammo: null } }) };
    await version('Flame Strike, Melee 20, Magic 1, Scored Fire', { ...BLADE, skillsXp: xpAt('melee', 20) }, 'scored_fire_rune', 'casts');
    await version('Flame Strike, Melee 1, Magic 20, Scored Fire', { ...BLADE, skillsXp: xpAt('magic', 20) }, 'scored_fire_rune', 'rune_level');
    return problems;
  },
  /* On the chain AS OF the lane's last file (PARTY-LEAVE-IDEM's move, boss-call-db BD-AGAIN): later full-replace catalogues
     (Etched's 12 g, the jewelry rows) own these rows at the chain end, so a re-apply there rolls them back by design. */
  'RUNE-LADDER-IDEM': async () => {
    const FILES = ['2027-03-08-rune-ladder-items-catalogue.generated.sql', '2027-03-08-rune-ladder-bench-tax-rates.generated.sql',
      '2027-03-08-rune-ladder-hunt-sessions-catalogue.generated.sql', '2027-03-08-rune-ladder-rune-spells.generated.sql', '2027-03-08-rune-ladder-slots.sql'];
    const FNS = ['public.hr_hunt_slot_check(jsonb)', 'public.hr_hunt_settings_view(uuid,integer)', 'public.hr_hunt_rune_store_state(uuid,integer,text,text)', 'public.hr_hunt_rune_spells()'];
    const { bootReplay } = await import('./schema-replay.mjs');
    const { db } = await bootReplay({ upTo: FILES[FILES.length - 1] });
    try {
      return await inTx(db, async () => {
        if (AS_OF_PLANT) {
          const d = String(await one(db, 'select pg_get_functiondef($1::regprocedure)', [AS_OF_PLANT.fn])).split(String.fromCharCode(13)).join('');
          if (d.split(AS_OF_PLANT.find).length !== 2) { AS_OF_PLANT.missed = true; return ['HARNESS: the plant\'s anchor is not in the body as of the file']; }
          await db.exec(d.replace(AS_OF_PLANT.find, () => AS_OF_PLANT.replace));
        }
        const image = async () => {
          const out = {};
          for (const fn of FNS) out[fn] = await one(db, `select jsonb_build_object('def', md5(replace(pg_get_functiondef($1::regprocedure), chr(13), '')), 'acl', (select proacl::text from pg_proc where oid = $1::regprocedure))`, [fn]);
          for (const t of ['hr_hunt_basic_supplies', 'hr_hunt_vendor_value', 'hr_items', 'hr_activities', 'hr_bench_tax_rates']) out[t] = await one(db, `select md5(coalesce(string_agg(x::text, '|' order by x::text), '')) from public.${t} x`);
          return out;
        };
        const before = await image();
        for (const f of FILES) {
          try { await db.exec(readFileSync(join(ROOT, 'supabase', 'migrations', f), 'utf8').replace(/\r\n/g, '\n')); }
          catch (e) { return [`the second apply of ${f} RAISED: ${String(e.message).split('\n')[0]}`]; }
        }
        const after = await image();
        return canon(after) === canon(before) ? [] : [`a second apply moved ${firstDiff(canon(before), canon(after))}`];
      });
    } finally { await db.close?.(); }
  },
  /* THE RUNE LADDER (Tyler 2026-11-05). One bar slot naming one store rune, the hero carrying none, every tier; both doors; the price read three ways. */
  'RUNE-LADDER': async (db, M) => {
    const problems = [];
    const FROM = Date.UTC(2026, 9, 29, 12, 0, 0);
    const pinNow = (ms) => db.query(`select set_config('hr.test_now', $1, true)`, [new Date(ms).toISOString()]);
    const exec = makeExec(db);
    const { storeChoices } = await import(pathToFileURL(join(ROOT, 'src', 'shell', 'bar-draft.js')).href);
    const CUTS = { closed: [30000, 60000, 90000, 120000], viewed: [17345, 41111, 77777, 120000] };
    const doors = { closed: { mode: 'tick' }, viewed: { mode: 'settle', bucket: null, project: true, live: true } };
    const slot = (store) => ({ action: { type: 'ability', id: 'fireball', store }, conditions: [], join: 'and' });
    const view = () => one(db, 'select public.hr_hunt_settings_view($1::uuid, 0) v', [UID]);
    const said = (x) => JSON.stringify({ usable: x && x.usable, why: x && x.why });
    const buys = (sid) => q(db, "select meta->'items' as items, (meta->>'gold')::bigint as gold from public.player_ledger where session_id = $1 and intent = 'supply_buy'", [sid]);
    const settle = async (path, h) => {
      for (const t of CUTS[path]) {
        await pinNow(h.from + t);
        const r = await M.HS.settleHunt({ exec, user: UID, slot: 0, grounds: groundsOf(M), atMs: h.from + t, ...(path === 'closed' ? { ...doors.closed, session: h.sid } : doors.viewed) });
        if (r && r.outcome === 'none' && r.reason === 'no_hunt') return true;
        if (!r || r.outcome !== 'paid') { problems.push(`${path}: the window to +${t} ms answered ${r && r.outcome}/${r && r.reason} ${JSON.stringify(r && r.body).slice(0, 200)}`); return false; }
      }
      return true;
    };
    const mage = (level, store) => ({ fromMs: FROM, gold: 100000, level, inv: { practice_wand: 1 }, bag: [],
      options: { supply_source: 'mine', on_empty: 'switch', gold_floor: 0, slots: [slot(store)] },
      beforeEnter: () => admin(db, UID, { equip: { weapon: 'practice_wand', shield: null, ammo: null } }) });
    const storeId = (tier) => (tier === 1 ? 'plain_fire_rune' : 'plain_' + M.RUNES.runeId('fire', tier));

    /* (1) EVERY TIER, AT ITS OWN LEVEL: read usable, buy only that row, charge the catalogue's price per cast; closed and viewed agree.
       (a tier's level is its Magic gate, runes.js versionLevel: 1 / 8 / 15 / 39 / 71 since the designer's ruling 29 section 7 item 10) */
    for (const t of M.RUNES.RUNE_TIERS) {
      const id = storeId(t.tier), lv = M.RUNES.versionLevel(t.tier);
      /* STORE-STEP (1062-store-step.sql): off the Danger scale a cast costs its row at the hero's Level (mage() sets it to the gate) */
      const price = M.SB.storeUsePrice(id, lv);
      const seen = {};
      await inTx(db, async () => {
        await pinNow(FROM);
        const h = await hunter(db, M, mage(lv, id));
        await db.query('savepoint ladder');
        for (const path of Object.keys(doors)) {
          const v = await view();
          const row = (v.store || []).find((r) => r.id === id);
          if (!row || row.price !== price) problems.push(`${id}: the view states ${JSON.stringify(row)}, the catalogue ${price}`);
          if (v.slots[0].action.store !== id || v.slots[0].usable !== true || v.slots[0].why) problems.push(`${id} at level ${lv}: ${path}: the slot reads ${said(v.slots[0])} naming ${v.slots[0].action.store}`);
          const shown = storeChoices({ type: 'ability', id: 'fireball' }, v.store, { magic: { level: lv } }).find((c) => c.id === id);
          if (!shown || shown.price !== price || shown.short) problems.push(`${id}: Configure action shows ${JSON.stringify(shown)}, the server charges ${price}`);
          if (await settle(path, h)) {
            const rows = await buys(h.sid);
            let uses = 0, gold = 0;
            for (const r of rows) {
              gold += Number(r.gold);
              for (const [k, it] of Object.entries(r.items || {})) {
                if (k !== id) problems.push(`${id}: ${path}: the hunt bought ${k}, a row its slot never named`);
                else { uses += Number(it.qty); if (Number(it.price) !== price) problems.push(`${id}: ${path}: the ledger's price is ${it.price}, the view said ${price}`); }
              }
            }
            if (!(uses > 0)) problems.push(`${id}: ${path}: the slot read usable and the engine bought nothing`);
            if (gold !== uses * price) problems.push(`${id}: ${path}: ${uses} casts debited ${gold} g at ${price} g a cast`);
            seen[path] = await snapshot(db, h.sid);
          }
          await db.query('rollback to savepoint ladder');
        }
      });
      if (seen.closed && seen.viewed && canon(seen.closed) !== canon(seen.viewed)) problems.push(`${id}: browser closed vs viewed wrote different rows ${firstDiff(canon(seen.closed), canon(seen.viewed))}`);
    }

    /* (2) ONE LEVEL SHORT: struck in words, nothing cast, nothing bought, never a cheaper rune; closed and viewed (one under the Scored gate). */
    const short = M.RUNES.versionLevel(2) - 1;
    await inTx(db, async () => {
      await pinNow(FROM);
      const h = await hunter(db, M, mage(short, 'plain_scored_fire_rune'));
      await db.query('savepoint short');
      for (const path of Object.keys(doors)) {
        const v = await view();
        if (v.slots[0].usable !== false || v.slots[0].why !== 'store_level') problems.push(`Magic ${short} naming Scored: ${path}: reads ${said(v.slots[0])}`);
        if (await settle(path, h)) {
          const rows = await buys(h.sid);
          if (rows.length) problems.push(`Magic ${short} naming Scored: ${path}: bought ${JSON.stringify(rows.map((r) => r.items))}`);
        }
        await db.query('rollback to savepoint short');
      }
    });

    /* (3) WHAT A SLOT MAY NAME: another family's row, any tier of it, an unknown row and a spell with no rune are refused; a saved Plain slot's rule id does not move
       when it is saved again. Since 2027-03-24-rune-supply.sql the door stores a rune spell's supply whole (own, onEmpty), so the id is the md5 of what it
       STORES (the backfill re-keyed every saved rune slot once, Tyler 2026-11-08); what it read back and sent again keeps that id. */
    await inTx(db, async () => {
      for (const [ability, store] of [['fireball', 'plain_ice_rune'], ['fireball', 'plain_scored_ice_rune'], ['fireball', 'plain_nothing_rune'], ['fireball', 'salted_shrimp'], ['challenge', 'plain_fire_rune']]) {
        const r = await one(db, 'select public.hr_hunt_slot_check($1::jsonb) v', [JSON.stringify({ action: { type: 'ability', id: ability, store }, conditions: [], join: 'and' })]);
        if (!r || r.error !== 'bad_store') problems.push(`${ability} naming ${store} answered ${JSON.stringify(r)}`);
      }
      const content = { action: { id: 'fireball', type: 'ability', store: 'plain_fire_rune' }, conditions: [], join: 'and' };
      const plain = await one(db, 'select public.hr_hunt_slot_check($1::jsonb) v', [JSON.stringify(content)]);
      const { id: _was, ...stored } = (plain && plain.slot) || {};
      const want = await one(db, "select 'r' || substr(md5($1::jsonb::text), 1, 8) as id", [JSON.stringify(stored)]);
      if (!plain || plain.ok !== true || plain.slot.id !== want) problems.push(`a saved Plain slot's rule id is not the md5 of what it stores: ${JSON.stringify(plain)} vs ${want}`);
      const again = await one(db, 'select public.hr_hunt_slot_check($1::jsonb) v', [JSON.stringify(stored)]);
      if (!again || again.ok !== true || !plain || again.slot.id !== plain.slot.id || canon(again.slot) !== canon(plain.slot)) problems.push(`a saved Plain slot sent again moved: ${JSON.stringify(again)} vs ${JSON.stringify(plain)}`);
    });
    return problems;
  },
  /* RUNE SUPPLY PER SLOT (Tyler 2026-11-08; 2027-03-24-rune-supply.sql), the server settle only, BOTH PATHS. A Fireball slot that says
     nothing spends the runes it ticks (every Fire rune) first, then BUYS the shop's tier-1 Fire rune and keeps casting; one settle key
     charges once. A slot set to "Leave the hunt" spends only what it ticks and ends runes_out, which the server re-proves; a forged one is refused. */
  'RUNE-SUPPLY': async (db, M) => {
    const problems = [];
    const FROM = Date.UTC(2026, 9, 29, 12, 0, 0);
    const pinNow = (ms) => db.query(`select set_config('hr.test_now', $1, true)`, [new Date(ms).toISOString()]);
    const exec = makeExec(db);
    const CHALKED = M.RUNES.runeId('fire', 1);
    const SCORED = M.RUNES.runeId('fire', 2);
    const SHOP = 'plain_fire_rune';
    /* STORE-STEP (1062-store-step.sql): off the Danger scale a cast costs its row at the hero's Level (mage() below: Level 20) */
    const price = M.SB.BASIC_INDEX[SHOP] ? M.SB.storeUsePrice(SHOP, 20) : null;
    if (!(price > 0) || M.SB.BASIC_INDEX[SHOP].partner !== CHALKED) return [`CONTROL: the shop's tier-1 Fire rune is ${JSON.stringify(M.SB.BASIC_INDEX[SHOP])}`];
    const FIRE = M.RUNES.RUNE_TIERS.map((t) => M.RUNES.runeId('fire', t.tier));
    /* (the closed door's first window ends at 10 s: since lane/engine-movement the mage pulls the corridor's rat, on its way, at once and
       casts three carried runes by 17 s, so a 30 s first window spent all four and never ended with one left) */
    const CUTS = { closed: [10000, ...Array.from({ length: 12 }, (_, i) => (i + 1) * 30000)], viewed: [17345, 41111, 77777, 120000, 151515, 199999, 243210, 300000, 333333, 360000] };
    const doors = { closed: { mode: 'tick' }, viewed: { mode: 'settle', bucket: null, project: true, live: true } };
    const slot0 = async () => (await one(db, 'select public.hr_hunt_settings_view($1::uuid, 0) v', [UID])).slots[0];
    const said = (x) => JSON.stringify({ usable: x && x.usable, why: x && x.why, own: x && x.action && x.action.own, onEmpty: x && x.action && x.action.onEmpty, store: x && x.action && x.action.store });
    const ownSpent = (sid, item) => one(db, "select coalesce(sum((meta->'items'->>$2)::int), 0)::int from public.player_ledger where session_id = $1 and intent = 'supply_own'", [sid, item]);
    const bought = async (sid) => {
      const out = { uses: 0, gold: 0, rows: 0, other: [] };
      for (const r of await q(db, "select meta->'items' as items, (meta->>'gold')::bigint as gold from public.player_ledger where session_id = $1 and intent = 'supply_buy'", [sid])) {
        out.rows++; out.gold += Number(r.gold);
        for (const [k, it] of Object.entries(r.items || {})) {
          if (k !== SHOP) out.other.push(k);
          else { out.uses += Number(it.qty); if (Number(it.price) !== price) out.other.push(`${k}@${it.price}`); }
        }
      }
      return out;
    };
    const left = (sid, item) => one(db, 'select coalesce((select qty_left from public.hunt_bag where session_id = $1 and item_id = $2), 0)::int', [sid, item]);
    /* Settle the cuts through one door; `each` runs after every landed window. True when the hunt was settled through (or ended). */
    const settle = async (path, h, each) => {
      for (const t of CUTS[path]) {
        await pinNow(h.from + t);
        const r = await M.HS.settleHunt({ exec, user: UID, slot: 0, grounds: groundsOf(M), atMs: h.from + t, ...(path === 'closed' ? { ...doors.closed, session: h.sid } : doors.viewed) });
        if (r && r.outcome === 'none' && r.reason === 'no_hunt') return true;
        if (!r || r.outcome !== 'paid') { problems.push(`${path}: the window to +${t} ms answered ${r && r.outcome}/${r && r.reason} ${JSON.stringify(r && r.body).slice(0, 200)}`); return false; }
        if (each) await each(t);
      }
      return true;
    };
    const mage = (action, inv, bag) => ({ fromMs: FROM, gold: 100000, level: 20, inv: { practice_wand: 1, ...inv }, bag,
      options: { supply_source: 'mine', on_empty: 'switch', gold_floor: 0, slots: [{ action, conditions: [], join: 'and' }] },
      beforeEnter: () => admin(db, UID, { equip: { weapon: 'practice_wand', shield: null, ammo: null } }) });
    const BARE = { type: 'ability', id: 'fireball' };
    const LEAVE = { type: 'ability', id: 'fireball', own: [CHALKED], onEmpty: 'leave' };
    const CARRIED = 4;

    /* (1) BUY ON EMPTY, THE DEFAULT: the bare slot is stored and read as ticking every Fire rune and buying the shop's tier-1 one; the carried
       Chalked runes go first, no rune is bought while one is left, then every cast is bought at the catalogue's price and the hunt hunts on. */
    const seen = {};
    await inTx(db, async () => {
      await pinNow(FROM);
      const h = await hunter(db, M, mage(BARE, { [CHALKED]: CARRIED }, [{ item: CHALKED, qty: CARRIED }]));
      await db.query('savepoint rune_supply');
      for (const path of Object.keys(doors)) {
        const v0 = await slot0();
        if (v0.usable !== true || v0.why || canon(v0.action.own) !== canon(FIRE) || v0.action.onEmpty !== 'store' || v0.action.store !== SHOP) {
          problems.push(`${path}: a Fireball slot that says nothing reads ${said(v0)}, want every Fire rune ticked and ${SHOP} bought`);
        }
        let buys = 0; let mixed = false; const buyWindows = [];
        const ok = await settle(path, h, async (t) => {
          const b = await bought(h.sid);
          if (b.uses > buys) {
            const rest = await left(h.sid, CHALKED);
            if (rest > 0) problems.push(`${path}: the window to +${t} ms bought ${b.uses - buys} ${SHOP} with ${rest} ticked ${CHALKED} still in the hunt bag`);
            buyWindows.push(t);
          } else if (buys === 0 && (await left(h.sid, CHALKED)) > 0 && (await ownSpent(h.sid, CHALKED)) > 0) mixed = true;
          buys = b.uses;
        });
        if (ok) {
          const spent = await ownSpent(h.sid, CHALKED);
          const b = await bought(h.sid);
          const s = await snapshot(db, h.sid);
          if (!mixed) problems.push(`${path}: CONTROL: no window cast a carried rune and ended with one left (the carried-first order is never seen)`);
          if (spent !== CARRIED) problems.push(`${path}: the slot cast ${spent} of its ${CARRIED} carried ${CHALKED} before the hunt's end`);
          if (!(b.uses > 0)) problems.push(`${path}: its ticked runes ran out and the slot bought nothing (it stopped casting)`);
          if (b.other.length) problems.push(`${path}: the hunt bought ${b.other.join(', ')}, not ${SHOP} at ${price} g`);
          if (b.gold !== b.uses * price) problems.push(`${path}: ${b.uses} bought casts debited ${b.gold} g at ${price} g a cast`);
          /* (casts come with the pulls, so a window may cast none: three windows that buy, the last a minute past the first, is "keeps casting") */
          if (buyWindows.length < 3 || buyWindows[buyWindows.length - 1] - buyWindows[0] < 60000) problems.push(`${path}: after its ticked runes ran out it bought only in the windows to +${buyWindows.join(", +")} ms (it stopped casting)`);
          if (s.session.ended_at) problems.push(`${path}: a buying slot ended the hunt ${s.session.end_reason}`);
          seen[path] = s;
        }
        await db.query('rollback to savepoint rune_supply');
      }
    });
    if (seen.closed && seen.viewed && canon(seen.closed) !== canon(seen.viewed)) problems.push(`buy on empty: browser closed vs viewed wrote different rows ${firstDiff(canon(seen.closed), canon(seen.viewed))}`);

    /* (2) ONE KEY CHARGES ONCE: the same settle keys re-committed answer replayed and move no gold, no rune, no row. */
    await inTx(db, async () => {
      await pinNow(FROM);
      const h = await hunter(db, M, mage(BARE, {}, []));
      await pinNow(h.from + 60000);
      const a = await settleTo(db, M, h.from + 60000);
      const b = await bought(h.sid);
      if (!(b.uses > 0)) { problems.push('one key: CONTROL: a slot with no carried rune bought nothing in its first minute'); return; }
      const s1 = canon(await snapshot(db, h.sid));
      const again = await M.HS.commitHuntSettle(exec, { ...a.commit, project: null });
      if (!again || again.ok !== true || again.stage !== 'replayed') problems.push(`one key: the same keys re-committed answered ${JSON.stringify(again).slice(0, 200)}`);
      const b2 = await bought(h.sid);
      if (b2.rows !== b.rows || b2.gold !== b.gold) problems.push(`one key: a replay charged again (${b.rows} row(s) ${b.gold} g, then ${b2.rows} row(s) ${b2.gold} g)`);
      if (canon(await snapshot(db, h.sid)) !== s1) problems.push('one key: a replay moved the hunt');
    });

    /* (3) LEAVE ON EMPTY: a slot ticking Chalked only, the hunt bag holding Scored too (Magic 20 casts it): every Chalked rune is cast, no
       Scored, nothing bought, and the hunt ends runes_out, the server proving it from its own bar and bag (the proposal names the spell). */
    const seen3 = {};
    await inTx(db, async () => {
      await pinNow(FROM);
      const h = await hunter(db, M, mage(LEAVE, { [CHALKED]: CARRIED, [SCORED]: 40 }, [{ item: CHALKED, qty: CARRIED }, { item: SCORED, qty: 40 }]));
      await db.query('savepoint rune_leave');
      for (const path of Object.keys(doors)) {
        const v0 = await slot0();
        if (v0.usable !== true || v0.why || canon(v0.action.own) !== canon([CHALKED]) || v0.action.onEmpty !== 'leave' || v0.action.store) problems.push(`${path}: a leaving slot with its rune carried reads ${said(v0)}`);
        if (await settle(path, h)) {
          const s = await snapshot(db, h.sid);
          if (s.session.end_reason !== 'runes_out') problems.push(`${path}: a leaving slot out of its ticked runes ended ${s.session.end_reason} (${JSON.stringify(s.session).slice(0, 200)})`);
          const ev = (s.events || []).find((e) => e[0] === 'ended');
          if (!ev || !ev[2] || ev[2].reason !== 'runes_out') problems.push(`${path}: the ended event reads ${JSON.stringify(ev)}`);
          if ((await ownSpent(h.sid, CHALKED)) !== CARRIED) problems.push(`${path}: it ended with ${CARRIED - (await ownSpent(h.sid, CHALKED))} ticked ${CHALKED} unspent`);
          if (await ownSpent(h.sid, SCORED)) problems.push(`${path}: the slot cast ${SCORED}, a rune it never ticked`);
          if ((await bought(h.sid)).rows) problems.push(`${path}: a leaving slot bought from the shop`);
          seen3[path] = s;
        }
        await db.query('rollback to savepoint rune_leave');
      }
    });
    if (seen3.closed && seen3.viewed && canon(seen3.closed) !== canon(seen3.viewed)) problems.push(`leave on empty: browser closed vs viewed wrote different rows ${firstDiff(canon(seen3.closed), canon(seen3.viewed))}`);

    /* (3b) A BAR SAVED UNDER A SHARED ABILITY'S OLD NAME (1997-runes-out-renamed.sql): a Spirit Blades hero's Flame Strike slot is played as Burning Blades, and
       that is the spell the engine says ran dry. The hunt ends as (3)'s does; a spell the slot never was is still refused. */
    for (const forged of [false, true]) await inTx(db, async () => {
      await pinNow(FROM);
      const old = { type: 'ability', id: 'flame_strike', own: [CHALKED], onEmpty: 'leave' }, h = await hunter(db, M, { ...mage({ ...old, id: 'burning_blades' }, { [CHALKED]: CARRIED, iron_spirit_blades: 1 }, [{ item: CHALKED, qty: CARRIED }]),
        beforeEnter: () => admin(db, UID, { equip: { weapon: 'iron_spirit_blades', shield: null, ammo: null } }) });
      await db.query("update public.player_action_sets set slots = replace(slots::text, 'burning_blades', 'flame_strike')::jsonb where user_id = $1", [UID]);
      if (forged) {
        await pinNow(h.from + 30000);
        const x = await settleTo(db, M, h.from + 30000, { tamper: (p) => { p.members[0].hunt.ended = { reason: 'runes_out', at: p.members[0].hunt.to, ability: 'fireball' }; } });
        if (!x.res || x.res.error !== 'end_not_proven') problems.push(`(3b) Fireball proved a Flame Strike slot dry: ${JSON.stringify(x.res).slice(0, 200)}`);
      } else if (await settle('closed', h)) {
        const s = await snapshot(db, h.sid);
        if (s.session.end_reason !== 'runes_out') problems.push(`(3b) a Flame Strike slot played as Burning Blades ended ${s.session.end_reason}, want runes_out`);
        if ((await ownSpent(h.sid, CHALKED)) !== CARRIED) problems.push(`(3b) it ended with ${CARRIED - (await ownSpent(h.sid, CHALKED))} ${CHALKED} unspent`);
      }
    });

    /* (4) NO TICKED RUNE PACKED: the view says runes_out before the first settle, and the engine leaves at once, the Scored untouched. */
    await inTx(db, async () => {
      await pinNow(FROM);
      const h = await hunter(db, M, mage(LEAVE, { [SCORED]: 40 }, [{ item: SCORED, qty: 40 }]));
      const v0 = await slot0();
      if (v0.usable !== false || v0.why !== 'runes_out') problems.push(`a leaving slot with none of its ticked runes packed reads ${said(v0)}, want runes_out`);
      if (await settle('closed', h)) {
        const s = await snapshot(db, h.sid);
        if (s.session.end_reason !== 'runes_out') problems.push(`a leaving slot with none of its ticked runes packed ended ${s.session.end_reason}`);
        if (await ownSpent(h.sid, SCORED)) problems.push(`a leaving slot with none of its ticked runes packed cast ${SCORED}`);
      }
    });

    /* (5) A FORGED runes_out: a leaving slot with its ticked runes still in the bag, and a buying slot out of runes: both refused, nothing moved. */
    const forge = (c) => { c.members[0].hunt.ended = { reason: 'runes_out', at: c.members[0].hunt.to, ability: 'fireball' }; };
    for (const [name, o] of [['a leaving slot with its ticked runes left', mage(LEAVE, { [CHALKED]: 200 }, [{ item: CHALKED, qty: 200 }])],
      ['a buying slot with no rune in the bag', mage(BARE, {}, [])]]) {
      await inTx(db, async () => {
        await pinNow(FROM);
        const h = await hunter(db, M, o);
        await pinNow(h.from + 30000);
        const x = await settleTo(db, M, h.from + 30000, { tamper: forge });
        if (!x.res || x.res.error !== 'end_not_proven') problems.push(`a forged runes_out on ${name} answered ${JSON.stringify(x.res).slice(0, 200)}, want end_not_proven`);
      });
    }
    return problems;
  },
  'NO-FIGHT': async (db, real) => inTx(db, async () => {
    const problems = [];
    const { M, done } = await bareOf(real.root);
    try {
    const SPAN = M.HSD.NO_FIGHT_END_MIN * 60000;
    const bare = { ...STRONG, minutesAgo: M.HSD.NO_FIGHT_END_MIN + 4, level: 30, gold: 700, inv: { practice_bow: 1 }, bag: [], options: { supply_source: 'mine', on_empty: 'end', slots: [] },
      beforeEnter: () => admin(db, UID, { equip: { weapon: 'practice_bow', shield: null, ammo: null } }) };
    const h = await hunter(db, M, bare);
    const exec = makeExec(db);
    const to = h.from + SPAN + 60000;
    const doors = {
      closed: { mode: 'tick', session: h.sid, cuts: ticksOf(90000, to - h.from)(h.from) },
      /* A PLAYER DOOR'S CATCH-UP STOPS AT ITS MEASURED ENGINE BUDGET (hunt-settle.js settleHunt, 800 ms of wall clock): an idle box landed the owed
         slices in one call, a busy one one slice a call, so these cuts ended the hunt on GitHub and stopped at swing 247 on a loaded PC. The door is
         pinned to the busy case, one 2-min slice a call (budget 0), and called as often as that takes; a real door is the hunt re-read, every 16 s. */
      viewed: { mode: 'settle', bucket: null, project: true, live: true, budget: () => M.HS.engineBudget(0), cuts: [h.from + 12345, h.from + 195000, h.from + 381111, h.from + 544321, to, to, to, to] },
    };
    await db.query('savepoint no_fight');
    const seen = {};
    for (const [path, d] of Object.entries(doors)) {
      const { cuts, budget, ...door } = d;
      for (const t of cuts) {
        const r = await M.HS.settleHunt({ exec, user: UID, slot: 0, grounds: groundsOf(M), atMs: t, ...door, ...(budget ? { budget: budget() } : {}) });
        if (!r || (r.outcome !== 'paid' && r.outcome !== 'none')) { problems.push(`${path}: the window to +${t - h.from} ms answered ${r && r.outcome}/${r && r.reason} ${JSON.stringify(r && r.body).slice(0, 200)}`); break; }
        if (r.outcome === 'none' || r.ended) break;
      }
      const s = await snapshot(db, h.sid);
      if (s.session.end_reason !== 'no_fight') problems.push(`${path}: a bare bow ended ${s.session.end_reason} (${JSON.stringify(s.session).slice(0, 200)})`);
      if (Date.parse(s.session.ended_at) !== h.from + SPAN) problems.push(`${path}: it ended at +${Date.parse(s.session.ended_at) - h.from} ms, not +${SPAN} ms`);
      if (s.tally.kills) problems.push(`${path}: CONTROL: the bare bow killed ${s.tally.kills}`);
      if (s.gold !== 700) problems.push(`${path}: the purse moved to ${s.gold} with the store shut`);
      if (!/^idle/.test(s.active)) problems.push(`${path}: the hero is ${s.active} after the end, not back in town`);
      if (!(s.events || []).some((e) => e[0] === 'ended' && e[2] && e[2].reason === 'no_fight')) problems.push(`${path}: no ended event names no_fight: ${JSON.stringify(s.events).slice(0, 200)}`);
      seen[path] = { at: s.session.ended_at, swing: s.session.swing, world: s.instance.world };
      await db.query('rollback to savepoint no_fight');
    }
    if (seen.closed.at !== seen.viewed.at || seen.closed.swing !== seen.viewed.swing) problems.push(`browser closed ${canon(seen.closed)} vs viewed ${canon(seen.viewed)}`);
    /* THE PROOF: the bare bow claims the end two minutes in, no kill to count against it: refused on the minutes alone. */
    await db.query('rollback'); await db.query('begin');
    const e = await hunter(db, M, bare);
    await settleTo(db, M, e.from + 60000);
    const early = await settleTo(db, M, e.from + 120000, { tamper: (c) => { c.members[0].hunt.ended = { reason: 'no_fight', at: c.members[0].hunt.to }; } });
    if (!early.res || early.res.error !== 'end_not_proven') problems.push(`a no_fight end two minutes in answered ${JSON.stringify(early.res).slice(0, 200)}, want end_not_proven`);
    /* A hunter who fights claims the end after the minutes, with a kill in the window: refused, nothing moved. */
    await db.query('rollback'); await db.query('begin');
    const f = await hunter(db, M, { ...STRONG, minutesAgo: M.HSD.NO_FIGHT_END_MIN + 4 });
    await settleTo(db, M, f.from + SPAN - 60000);
    let killsInWindow = 0;
    const x = await settleTo(db, M, f.from + SPAN + 60000, { tamper: (c) => { killsInWindow = c.members[0].delta.journal.meta.kills; c.members[0].hunt.ended = { reason: 'no_fight', at: c.members[0].hunt.to }; } });
    if (!(killsInWindow > 0)) problems.push('CONTROL: the fighting hunter killed nothing in the forged window');
    if (!x.res || x.res.error !== 'end_not_proven') problems.push(`a no_fight end with ${killsInWindow} kill(s) in its window answered ${JSON.stringify(x.res).slice(0, 200)}, want end_not_proven`);
    return problems;
    } finally { done(); }
  }),
  'NO-KILLS': async (db, M) => inTx(db, async () => {
    const problems = [];
    const SPAN = M.HSD.NO_KILL_END_MIN * 60000;
    /* BEFORE THE MINUTES: a bare bow claims the end two minutes in, no kill to count against it: refused on the minutes alone. */
    const bare = { ...STRONG, minutesAgo: M.HSD.NO_KILL_END_MIN + 4, level: 30, gold: 700, inv: { practice_bow: 1 }, bag: [], options: { supply_source: 'mine', on_empty: 'end', slots: [] },
      beforeEnter: () => admin(db, UID, { equip: { weapon: 'practice_bow', shield: null, ammo: null } }) };
    const { M: N, done } = await bareOf(M.root);
    const e = await hunter(db, N, bare);
    await settleTo(db, N, e.from + 60000);
    let killsEarly = -1;
    const early = await settleTo(db, N, e.from + 120000, { tamper: (c) => { killsEarly = c.members[0].delta.journal.meta.kills; c.members[0].hunt.ended = { reason: 'no_kills', at: c.members[0].hunt.to }; } });
    done();
    if (killsEarly !== 0) problems.push('CONTROL: the bare bow\'s forged window counts ' + killsEarly + ' kill(s)');
    if (!early.res || early.res.error !== 'end_not_proven') problems.push(`a no_kills end two minutes in answered ${JSON.stringify(early.res).slice(0, 200)}, want end_not_proven`);
    /* AFTER THE MINUTES, A KILL IN THE WINDOW: a hunter who fights claims the end: refused, nothing moved. */
    await db.query('rollback'); await db.query('begin');
    /* (fed for the whole span: a hunt that runs out of food first ends heals_out, not here) */
    const f = await hunter(db, M, { ...STRONG, minutesAgo: M.HSD.NO_KILL_END_MIN + 4, inv: { cooked_shrimp: 600 }, bag: [{ item: 'cooked_shrimp', qty: 500 }] });
    await settleTo(db, M, f.from + SPAN - 60000);
    let killsInWindow = 0;
    const x = await settleTo(db, M, f.from + SPAN + 60000, { tamper: (c) => { killsInWindow = c.members[0].delta.journal.meta.kills; c.members[0].hunt.ended = { reason: 'no_kills', at: c.members[0].hunt.to }; } });
    if (!(killsInWindow > 0)) problems.push('CONTROL: the fighting hunter killed nothing in the forged window');
    if (!x.res || x.res.error !== 'end_not_proven') problems.push(`a no_kills end with ${killsInWindow} kill(s) in its window answered ${JSON.stringify(x.res).slice(0, 200)}, want end_not_proven`);
    return problems;
  }),
  STORE: async (db, M) => inTx(db, async () => {
    const problems = [];
    const { sid, from } = await hunter(db, M, { ...WEAK, options: { supply_source: 'mine', on_empty: 'switch', gold_floor: 0 }, gold: 5000 });
    const lv0 = await one(db, 'select public.hr_level_of($1::uuid, 0)', [UID]);
    await run(db, M, from, ticksOf(90000, SPAN_MS));
    const s = await snapshot(db, sid);
    const lv1 = await one(db, 'select public.hr_level_of($1::uuid, 0)', [UID]);
    const rows = await q(db, `select meta from public.player_ledger where session_id = $1 and kind = 'hunt' and intent = 'supply_buy' order by id`, [sid]);
    if (!rows.length) return ['CONTROL: an empty bag under switch bought nothing'];
    let cost = 0;
    for (const r of rows) {
      for (const [id, x] of Object.entries(r.meta.items)) {
        /* STORE-STEP (1062-store-step.sql): off the Danger scale a use is priced at the buyer's Level (src/core/wage.js levelStep), the
           Level its window opened at: some Level from the hunt's first to its last */
        const at = [];
        for (let L = lv0; L <= lv1; L++) at.push(M.SB.storeUsePrice(id, L));
        if (!M.SB.BASIC_INDEX[id] || !at.includes(x.price)) problems.push(`${id} was sold at ${x.price}, its price at the hero's Levels ${lv0}-${lv1} is ${[...new Set(at)].join(' / ')}`);
        cost += x.qty * x.price;
      }
    }
    if (s.tally.supply_gold !== cost || Number(s.ledger.supply_buy[0]) !== -cost) problems.push(`the store's gold ${s.tally.supply_gold} / ${s.ledger.supply_buy[0]} is not the ${cost} its rows priced`);
    if (s.gold !== 5000 + s.tally.coins - cost + (s.tally.cover_gold || 0)) problems.push(`gold ${s.gold} != 5000 + coins ${s.tally.coins} - store ${cost}`);
    /* Under the hero's `end`, the store sells nothing. */
    await db.query('rollback'); await db.query('begin');
    const e = await hunter(db, M, { ...WEAK, options: { on_empty: 'end' }, gold: 5000 });
    await run(db, M, e.from, ticksOf(90000, SPAN_MS));
    const n = await one(db, `select count(*)::int from public.player_ledger where session_id = $1 and intent = 'supply_buy'`, [e.sid]);
    if (n) problems.push(`the store sold ${n} time(s) under the hero's end`);
    return problems;
  }),
  END: async (db, M) => inTx(db, async () => {
    const problems = [];
    /* The bar eats the carried Cooked Shrimp under 99% HP (the eat-at is a slot condition, Tyler 2026-10-19). */
    const eat99 = [{ action: { type: 'consume', id: 'cooked_shrimp' }, conditions: [{ metric: 'self_hp_pct', op: 'lt', value: 99 }], join: 'and' }];
    const { sid, from } = await hunter(db, M, { ...WEAK, options: { on_empty: 'end', slots: eat99 }, inv: { cooked_shrimp: 3 },
      bag: [{ item: 'cooked_shrimp', qty: 3, essential: true }] });
    await run(db, M, from, ticksOf(90000, SPAN_MS));
    const s = await snapshot(db, sid);
    if (!s.session.ended_at) return [`CONTROL: the hunt did not end (${JSON.stringify(s.session)})`];
    if (s.session.end_reason !== 'heals_out') problems.push(`a dry essential heal line ended ${s.session.end_reason}, not heals_out`);
    if (s.bag.cooked_shrimp[1] !== 0) problems.push('heals_out ended a hunt with food left');
    /* With nothing essential to run out of, the first death ends it: `died`, home at full HP, resuming. */
    await db.query('rollback'); await db.query('begin');
    const f = await hunter(db, M, hearth(DOOMED));
    await run(db, M, f.from, ticksOf(90000, SPAN_MS));
    const sf = await snapshot(db, f.sid);
    const maxHp = Number(await one(db, `select (public.hr_vitals_of($1::uuid, 0)->>'max_hp')::int`, [UID]));
    if (sf.session.end_reason !== 'died' || (sf.deaths || []).length !== 1) problems.push(`a hero with no essential line ended ${sf.session.end_reason} after ${(sf.deaths || []).length} death(s)`);
    if (sf.hp !== maxHp) problems.push(`a dead hero is home at ${sf.hp} of ${maxHp} HP, not full`);
    if (sf.active !== HEARTH) problems.push(`a death resumed ${sf.active}, not the last activity (${HEARTH})`);
    /* A died end with no death journalled is refused. */
    await db.query('rollback'); await db.query('begin');
    const g = await hunter(db, M, STRONG);
    const t = await settleTo(db, M, g.from + 120000, { tamper: (c) => { c.members[0].hunt.ended = { reason: 'died', at: c.members[0].hunt.to }; } });
    if (!t.res || t.res.error !== 'end_not_proven') problems.push(`a died end with no death answered ${JSON.stringify(t.res).slice(0, 200)}`);
    /* A death journalled with the hunt left running is refused: the death owes its end. */
    await db.query('rollback'); await db.query('begin');
    const k = await hunter(db, M, DOOMED);
    let owed = null;
    for (const at of ticksOf(90000, SPAN_MS)(k.from)) {
      let hit = false;
      const x = await settleTo(db, M, at, { tamper: (c) => {
        const mh = c.members[0];
        if ((mh.delta.deaths || []).length) { hit = true; mh.hunt.ended = null; }
      } });
      if (hit) { owed = x.res; break; }
      if (!x.res || x.res.ok !== true) break;
    }
    if (!owed) problems.push('CONTROL: no window carried the death');
    else if (owed.error !== 'end_missing') problems.push(`a death with the hunt left running answered ${JSON.stringify(owed).slice(0, 200)}`);
    return problems;
  }),
  /* A FULL BAG ENDS THE HUNT (1094-bag-full-ends-hunt.sql; audit pass 2 B-05: "122 of 100 spaces", loot kept arriving; the redesign's
     rule, docs/design/redesign/10-premium.md section 4: "a full bag can end a hunt"), once the account's Storage is full too (2580). A hero whose bag, counting the hunt bag's lines that
     come home with it, holds all but one of its spaces in kinds the ground never drops hunts until a drop takes the last space: the hunt
     ends bag_full, the bag never passes its cap (in any window, nor after the walk home), every window lands, nothing is refused or
     forfeited. Then the fuse itself: a hunt delta that brings a new kind to the full bag, stamped as the settle stamps it
     (hr.hunt_session), is refused bank_full. BOTH PATHS: the browser closed (the tick's door) and the hunt viewed (the player's settle
     door). Red before the fix: the loot passed the cap and the hunt never ended. */
  'BAG-CAP': async (db, M) => inTx(db, async () => {
    const problems = [];
    const exec = makeExec(db);
    const DOORS = {
      'the browser closed': (sid) => ({ mode: 'tick', session: sid }),
      'the hunt viewed': () => ({ mode: 'settle', bucket: null, project: true, live: true }),
    };
    for (const [path, door] of Object.entries(DOORS)) {
      /* (lane/sig-flame) the fire dark (each path's own transaction): the count with nothing burned. Until 1169 the proof answered a hunt
         with a hunt_flame row as "the fire was lit" before it counted (GitHub 47622939521: "the proof forgets the hunt bag's lines" stayed
         green); the count with the fire lit is BAG-CAP-LIT's */
      await db.query("update public.hr_flags set enabled = false where key = 'inner_flame'");
      /* a hunt-bag line of a kind the bag no longer holds (all 40 packed): it comes home, so it takes a space */
      const h = await hunter(db, M, { minutesAgo: 6, level: 12, inv: { cooked_shrimp: 40 }, bag: [{ item: 'cooked_shrimp', qty: 40 }] });
      const cap = Number(await one(db, 'select bank_cap from public.player_state where user_id = $1 and slot = 0', [UID]));
      const drops = ['rat', 'wolf'].flatMap((k) => M.MONSTERS[k].drops.map((d) => d.id));
      const lines = (await q(db, 'select item_id from public.hunt_bag where session_id = $1 and qty_left > 0', [h.sid])).map((r) => r.item_id);
      await keepHome(db, UID, lines);   // locked, so a line that comes home takes its space (1970 sends the rest to Storage)
      /* the bag one space under its cap: its kinds (none the ground drops, none a hunt-bag line holds) and the lines that come home */
      await db.query('delete from public.player_inventory where user_id = $1 and slot = 0', [UID]);
      await db.query(`insert into public.player_inventory (user_id, slot, item_id, qty)
        select $1, 0, i.item_id, 1 from public.hr_items i where not (i.item_id = any ($2::text[])) order by i.item_id limit $3`,
        [UID, [...drops, ...lines], cap - 1 - lines.length]);
      await storageWith(db, UID, 0, drops);   // Storage full too (2580): only then does a full bag end the hunt
      const stacks = async () => Number(await one(db, 'select count(*) from public.player_inventory where user_id = $1 and slot = 0', [UID]));
      if (await stacks() + lines.length !== cap - 1) { problems.push(`${path}: CONTROL: the bag holds ${await stacks()} kinds and ${lines.length} lines of ${cap}`); continue; }
      const ended = async () => one(db, 'select ended_at is not null from public.hunt_sessions where id = $1', [h.sid]);
      let paid = 0;
      for (let t = 60000; t <= 360000 && !(await ended()); t += 60000) {
        const r = await M.HS.settleHunt({ exec, user: UID, slot: 0, grounds: groundsOf(M), atMs: h.from + t, ...door(h.sid) });
        if (!r || r.outcome !== 'paid') problems.push(`${path}: the window to +${t} ms answered ${r && r.outcome}/${r && r.reason}`);
        else paid++;
        if (await stacks() > cap) problems.push(`${path}: the window to +${t} ms left the bag at ${await stacks()} of ${cap} kinds`);
      }
      const dropped = Number(await one(db, 'select count(*) from public.player_inventory where user_id = $1 and slot = 0 and item_id = any ($2::text[])', [UID, drops]));
      if (!paid || !dropped) { problems.push(`${path}: CONTROL: ${paid} window(s) paid, ${dropped} kind(s) of the ground's drops landed in six minutes`); continue; }
      const lit = Number(await one(db, 'select count(*) from public.hunt_flame where session_id = $1', [h.sid]));
      if (lit) problems.push(`${path}: CONTROL: the hunt froze a fire (${lit} hunt_flame row), so the proof's count is not what ended it`);
      const s = await snapshot(db, h.sid);
      if (s.session.end_reason !== 'bag_full' || s.session.forfeit) problems.push(`${path}: the hunt ended ${s.session.end_reason} (forfeit ${s.session.forfeit}), not bag_full`);
      if (await stacks() !== cap) problems.push(`${path}: home from a full bag, it holds ${await stacks()} of ${cap} kinds`);
      const refused = await one(db, `select count(*) from public.hr_rejections where user_id = $1 and code = 'bank_full'`, [UID]);
      if (Number(refused) !== 0) problems.push(`${path}: ${refused} bank_full refusal row(s) for a hunter`);
      /* THE FUSE: a forged hunt delta, stamped as the settle stamps it, brings more new kinds to the full bag than all of Storage holds */
      const both = Number(await one(db, 'select public.hr_storage_room_cap($1::uuid)', [UID]));
      const fresh = (await q(db, `select i.item_id from public.hr_items i where not exists (select 1 from public.player_inventory p
        where p.user_id = $1 and p.slot = 0 and p.item_id = i.item_id) and not exists (select 1 from public.hr_hearthfind_items h where h.item_id = i.item_id)
        order by i.item_id limit $2`, [UID, both + 1])).map((r) => r.item_id);
      if (fresh.length !== both + 1) problems.push(`${path}: CONTROL: ${fresh.length} new kinds to forge, want ${both + 1}`);
      const ver = await one(db, 'select version from public.player_state where user_id = $1 and slot = 0', [UID]);
      const [f] = await exec(`select set_config('hr.hunt_session', $5, true) as stamp,
        public.hr_apply($1::uuid, 0, $2::bigint, $3::uuid, $4::text::jsonb) as r`,
        [UID, ver, idem(), JSON.stringify({ items: Object.fromEntries(fresh.map((id) => [id, 1])), journal: { kind: 'admin', intent: 's1_probe' } }), h.sid]);
      await db.query("select set_config('hr.hunt_session', '', true)");
      if (!f || !f.r || f.r.error !== 'bank_full') problems.push(`${path}: a hunt delta past the bag and all of Storage answered ${JSON.stringify(f && f.r).slice(0, 200)}`);
      await db.query('rollback'); await db.query('begin');
    }
    return problems;
  }),
  /* A BAG BOUGHT BIGGER DURING A HUNT (Tyler 2026-12-25: "do i have to be in town to buy more bag space?"; the Inventory's Upgrade Bag sells it
     anywhere): BAG-CAP's hero, one space under the size with Storage full, buys the next size mid-hunt. The sale goes through at its price, the hunt
     stays open, and from the next window it holds more kinds than the old size and does not end on it. BOTH PATHS. */
  'BAG-CAP-GROWS': async (db, M) => inTx(db, async () => {
    const problems = [], exec = makeExec(db), drops = ['rat', 'wolf'].flatMap((k) => M.MONSTERS[k].drops.map((d) => d.id));
    const DOORS = { 'the browser closed': (sid) => ({ mode: 'tick', session: sid }), 'the hunt viewed': () => ({ mode: 'settle', bucket: null, project: true, live: true }) };
    for (const [path, door] of Object.entries(DOORS)) {
      await db.query("update public.hr_flags set enabled = false where key = 'inner_flame'");
      const h = await hunter(db, M, { minutesAgo: 6, level: 12, inv: { cooked_shrimp: 40 }, bag: [{ item: 'cooked_shrimp', qty: 40 }] });
      const row = async () => (await q(db, 'select bank_cap, version from public.player_state where user_id = $1 and slot = 0', [UID]))[0];
      const stacks = async () => Number(await one(db, 'select count(*) from public.player_inventory where user_id = $1 and slot = 0', [UID]));
      const settle = (t) => M.HS.settleHunt({ exec, user: UID, slot: 0, grounds: groundsOf(M), atMs: h.from + t, ...door(h.sid) });
      const cap = Number((await row()).bank_cap), next = (await one(db, 'select public.hr_bag_expand_view($1::uuid, 0)', [UID])).next;
      const lines = (await q(db, 'select item_id from public.hunt_bag where session_id = $1 and qty_left > 0', [h.sid])).map((r) => r.item_id);
      await keepHome(db, UID, lines);
      await db.query('delete from public.player_inventory where user_id = $1 and slot = 0', [UID]);
      await db.query(`insert into public.player_inventory (user_id, slot, item_id, qty)
        select $1, 0, i.item_id, 1 from public.hr_items i where not (i.item_id = any ($2::text[])) order by i.item_id limit $3`, [UID, [...drops, ...lines], cap - 1 - lines.length]);
      await storageWith(db, UID, 0, drops);
      await db.query('insert into public.account_wallet (user_id, gold) values ($1, $2) on conflict (user_id) do update set gold = excluded.gold', [UID, next.gold]);
      const [b] = await exec('select public.hr_unlock_buy($1::uuid, 0, $2::bigint, $3::uuid, $4::text) as r', [UID, (await row()).version, idem(), next.offer]);
      if (!b || !b.r || b.r.ok !== true) problems.push(`${path}: the sale during the hunt answered ${JSON.stringify(b && b.r).slice(0, 200)}`);
      const left = Number(await one(db, 'select gold from public.account_wallet where user_id = $1', [UID])), size = Number((await row()).bank_cap);
      if (size !== cap + next.adds || left !== 0) problems.push(`${path}: after the sale the bag holds ${size} (want ${cap + next.adds}) and the purse ${left}`);
      for (let t = 60000; t <= 360000; t += 60000) await settle(t);
      const s = await snapshot(db, h.sid), held = await stacks() + lines.length;
      if (s.session.end_reason || s.session.forfeit) problems.push(`${path}: the hunt ended ${s.session.end_reason} (forfeit ${s.session.forfeit}) in a bag with room`);
      if (held <= cap) problems.push(`${path}: six minutes on, the hunt filled ${held} spaces, never past the old ${cap}`);
      await db.query('rollback'); await db.query('begin');
    }
    return problems;
  }),
  /* A FULL BAG SENDS ITS LOOT TO STORAGE (2580-hunt-loot-to-storage.sql; the full playthrough 2026-12-24, finding 1: a healer's bag filled after 57
     minutes, she walked home and the rest hunted on until one died). BOTH PATHS, the bag one space under its size:
     OPEN  Storage has room: the hunt hunts on, the bag never passes its size, and every unit the tally says was picked up is in the bag or in Storage.
     LAST  Storage has one space: the hunt ends bag_full once both are full, at the same instant with the same loot whichever way it is watched.
     SENT  a commit sent twice moves nothing the second time.
     SHUT  Storage fills between the read and the commit: nothing is lost or refused, the loot waits in the bag past its size, and goes once there is room. */
  'BAG-ROOM': async (db, M) => inTx(db, async () => {
    const problems = [];
    const drops = ['rat', 'wolf'].flatMap((k) => M.MONSTERS[k].drops.map((d) => d.id));
    const VIEWED = (from) => [from + 7001, from + 33333, from + 99999, from + 170001, from + 250001, from + 360000];
    const setup = async (free, open = 1) => {
      await db.query("update public.hr_flags set enabled = false where key = 'inner_flame'");
      const h = await hunter(db, M, { minutesAgo: 6, level: 12, inv: { cooked_shrimp: 40 }, bag: [{ item: 'cooked_shrimp', qty: 40 }] });
      const cap = Number(await one(db, 'select bank_cap from public.player_state where user_id = $1 and slot = 0', [UID]));
      const lines = (await q(db, 'select item_id from public.hunt_bag where session_id = $1 and qty_left > 0', [h.sid])).map((r) => r.item_id);
      await keepHome(db, UID, lines);
      await db.query('delete from public.player_inventory where user_id = $1 and slot = 0', [UID]);
      await db.query(`insert into public.player_inventory (user_id, slot, item_id, qty)
        select $1, 0, i.item_id, 1 from public.hr_items i where not (i.item_id = any ($2::text[])) order by i.item_id limit $3`, [UID, [...drops, ...lines], cap - open - lines.length]);
      if (free !== null) await storageWith(db, UID, free, drops);
      return { ...h, cap, lines };
    };
    const held = async (h) => {
      const bag = await one(db, 'select coalesce(jsonb_object_agg(item_id, qty), $2::jsonb) from public.player_inventory where user_id = $1 and slot = 0', [UID, '{}']);
      const store = await one(db, 'select coalesce(jsonb_object_agg(item_id, qty), $3::jsonb) from public.account_bank where user_id = $1 and item_id = any ($2::text[])', [UID, drops, '{}']);
      const s = await snapshot(db, h.sid), loot = (s.tally && s.tally.loot) || {}, stored = (s.tally && s.tally.stored) || {};
      const rows = await q(db, "select qty::int n, qty_in, meta from public.player_ledger where user_id = $1 and intent = 'hunt_to_storage' order by id", [UID]);
      return { s, loot, stored, bag, store, rows, kinds: new Set([...Object.keys(bag), ...h.lines]).size, over: Number(await one(db, 'select count(*) from public.hr_rejections where user_id = $1', [UID])) };
    };
    /* every unit picked up is in one place, the tally names what went to Storage, and the journal's rows add up to it */
    const whole = (at, h, r) => {
      for (const id of new Set([...drops, ...Object.keys(r.loot)])) {
        const got = Number(r.loot[id]) || 0, now = (Number(r.bag[id]) || 0) + (Number(r.store[id]) || 0);
        if (got !== now) problems.push(`${at}: ${got} ${id} picked up, ${now} held (bag ${r.bag[id] || 0}, Storage ${r.store[id] || 0})`);
      }
      if (canon(r.stored) !== canon(r.store)) problems.push(`${at}: the tally says ${canon(r.stored)} went to Storage, which holds ${canon(r.store)}`);
      const moved = {}; for (const x of r.rows) for (const [k, n] of Object.entries(x.meta.items)) moved[k] = (moved[k] || 0) + Number(n);
      if (canon(moved) !== canon(r.store) || r.rows.some((x) => x.qty_in !== null || x.n !== -Object.values(x.meta.items).reduce((a, n) => a + Number(n), 0))) problems.push(`${at}: the journal's moves read ${canon(moved)} (${r.rows.length} rows)`);
      if (r.over) problems.push(`${at}: ${r.over} refusal row(s)`);
    };
    const PATHS = { 'the browser closed': ticksOf(60000, 360000), 'the hunt viewed': VIEWED };
    const last = {};
    for (const [path, cuts] of Object.entries(PATHS)) {
      const h = await setup(null);
      for (const at of cuts(h.from)) {
        const r = await settleTo(db, M, at);
        if (!r.res || r.res.ok !== true) problems.push(`${path} OPEN: +${at - h.from} ms answered ${JSON.stringify(r.res).slice(0, 200)}`);
        const x = await held(h); if (x.kinds > h.cap) problems.push(`${path} OPEN: +${at - h.from} ms left ${x.kinds} kinds in a bag of ${h.cap}`);
      }
      const r = await held(h);
      whole(path + ' OPEN', h, r);
      if (r.s.session.ended_at !== null) problems.push(`${path} OPEN: the hunt ended ${r.s.session.end_reason} with room in Storage`);
      if (Object.keys(r.store).length < 2) problems.push(`${path} OPEN: CONTROL: ${Object.keys(r.store).length} kind(s) reached Storage`);
      if (r.kinds !== h.cap) problems.push(`${path} OPEN: ${r.kinds} kinds in a bag of ${h.cap}: Storage was used before the bag was full`);
      await db.query('rollback'); await db.query('begin');
    }
    /* ONE and THREE spaces left: the hunt ends on the drop that takes the last (three: a kind already sent takes no second space). PLACED: Storage has two
       spaces and holds every drop already, so nothing takes a space and the hunt goes on, as with none left at all (FULL). MIXED: two spaces in the bag, none in Storage, which
       holds Bones and Raw Rat Meat: the drops fill the bag past it, the two that have a place take no space of it, and the second kind without one ends it */
    for (const [name, free, placed, mixed] of [['LAST', 1], ['THREE', 3], ['PLACED', 2, true], ['FULL', 0, true], ['MIXED', 0, true, true]]) {
    const kept = [...new Set(drops)].filter((id) => !mixed || id === 'bones' || id === 'raw_rat_meat');   // by name: a kind added to the rat's drops moved every second one (2026-12-26)
    const room = await setup(placed ? null : free, mixed ? 2 : 1);
    if (placed) { await db.query('insert into public.account_bank (user_id, item_id, qty) select $1, unnest($2::text[]), 1', [UID, kept]); await storageWith(db, UID, free, drops); }
    await db.query('savepoint bag_room');
    for (const [path, plain] of Object.entries(PATHS)) {
      /* MIXED is watched drop by drop, so a settle falls between the kind that has its place and the ones that have none */
      const h = room, cuts = mixed && plain === VIEWED ? (from) => Array.from({ length: 60 }, (_, i) => from + 7001 + i * 1500) : plain;
      for (const at of cuts(h.from)) { if (await one(db, 'select ended_at is not null from public.hunt_sessions where id = $1', [h.sid])) break; await settleTo(db, M, at); }
      const r = await held(h);
      if (placed) { for (const id of kept) { r.store[id] = Number(r.store[id]) - 1; if (!r.store[id]) delete r.store[id]; } }
      whole(path + ' ' + name, h, r);
      if (r.s.session.end_reason !== (placed && !mixed ? null : 'bag_full')) problems.push(`${path} ${name}: the hunt ended ${r.s.session.end_reason}, want ${placed && !mixed ? 'it still running, every drop having a place' : 'bag_full'}`);
      if (r.kinds !== h.cap || (placed ? !Object.keys(r.store).length || (mixed && Object.keys(r.loot).filter((id) => !kept.includes(id)).length !== 2) : Object.keys(r.store).length !== free)) problems.push(`${path} ${name}: home with ${r.kinds} of ${h.cap} kinds and ${Object.keys(r.store).length} sent to Storage's ${free} space(s)`);
      last[path] = canon({ ended: r.s.session.ended_at && Date.parse(r.s.session.ended_at) - h.from, loot: r.loot, kills: r.s.tally.kills, xp: r.s.tally.xp });
      await db.query('rollback to savepoint bag_room');
    }
    await db.query('rollback'); await db.query('begin');
    if (last['the browser closed'] !== last['the hunt viewed']) problems.push(`${name}: viewed and closed ended apart ${firstDiff(...Object.values(last))}`);
    }

    let h = await setup(null), sent = null;
    await settleTo(db, M, h.from + 360000, { tamper: (c) => { sent = JSON.parse(JSON.stringify(c)); } });
    const one1 = await held(h);
    const again = await M.HS.commitHuntSettle(makeExec(db), { ...sent, project: null }), two = await held(h);
    if (!Object.keys(one1.store).length) problems.push('SENT: CONTROL: nothing reached Storage');
    if (!again || again.replayed !== true) problems.push(`SENT: the commit sent again answered ${JSON.stringify(again).slice(0, 200)}`);
    if (canon([one1.bag, one1.store, one1.stored, one1.rows]) !== canon([two.bag, two.store, two.stored, two.rows])) problems.push('SENT: the commit sent again moved something');
    await db.query('rollback'); await db.query('begin');

    h = await setup(null);
    const read = await M.HS.readHuntSettle({ exec: makeExec(db), user: UID, slot: 0, grounds: groundsOf(M), atMs: h.from + 180000 }, 'tick');
    const plan = await M.HS.proposeHuntSettle(read, read.toMs, 0);
    await storageWith(db, UID, 0, drops);
    const late = await M.HS.commitHuntSettle(makeExec(db), { ...plan.commit, project: null });
    let r = await held(h);
    whole('SHUT', h, r);
    if (!late || late.ok !== true) problems.push(`SHUT: the window answered ${JSON.stringify(late).slice(0, 200)}`);
    if (!(r.kinds > h.cap) || Object.keys(r.store).length) problems.push(`SHUT: ${r.kinds} kinds in a bag of ${h.cap}, ${Object.keys(r.store).length} in a full Storage`);
    await db.query('delete from public.account_bank where user_id = $1', [UID]);
    await db.query('select public.hr_hunt_loot_home($1::uuid, 0, $2::uuid)', [UID, h.sid]);
    r = await held(h);
    whole('SHUT, then room', h, r);
    if (r.kinds !== h.cap) problems.push(`SHUT, then room: ${r.kinds} kinds in a bag of ${h.cap}`);
    return problems;
  }),
  /* A FULL BAG IS COUNTED WITH THE FIRE LIT (1169-bag-full-burned-kinds.sql; Security 2026-12-06 S-75 R-1, F-1, probe SF-1). Lit, every hunt
     has a hunt_flame row from its first instant, and 1096's proof answered that row as "the fire was lit" before it counted: a forged
     bag_full ended any lit hunt. The count now adds the kinds this window's walk burned for the session (hr.flame_burned): the engine counts
     a pickup the fire takes as it counts every pickup (member.js THE BAG'S ROOM).
     (a) HONEST, BOTH PATHS (the browser closed, the hunt viewed): weak skeletons drop Bones (spared for trade, it lands) and Bone Chips (the
         fire's); the bag holds Bones and all but one space in kinds the ground never drops, no Bone Chips; the stoke rule Keep Full. The first
         Bone Chips take the engine's last space and the walk burns them to zero: the hunt ends bag_full, every window lands, the bag one
         under its cap in the database (the fire holds the last kind).
     (b) FORGED, SF-1's lit half: an empty bag, stoke Off (nothing burns), a commit tampered to end bag_full: end_not_proven, the hunt open. */
  'BAG-CAP-LIT': async (db, M) => inTx(db, async () => {
    const problems = [];
    const exec = makeExec(db);
    const DOORS = {
      'the browser closed': (sid) => ({ mode: 'tick', session: sid }),
      'the hunt viewed': () => ({ mode: 'settle', bucket: null, project: true, live: true }),
    };
    const FIRE = 'bone_chips', KEPT = 'bones';
    const stoke = (keep) => db.query(`insert into public.company_flame (user_id) values ($1) on conflict (user_id) do nothing;`, [UID])
      .then(() => db.query(`update public.company_flame set stoke = public.hr_flame_stoke_clamp(jsonb_build_object('keep', $2::text)), height_mpts = 0,
                              flame_points = 0, carry_ms = 0 where user_id = $1`, [UID, keep]));
    const stacks = async () => Number(await one(db, 'select count(*) from public.player_inventory where user_id = $1 and slot = 0', [UID]));
    const ended = async (sid) => one(db, 'select ended_at is not null from public.hunt_sessions where id = $1', [sid]);
    /* one path in its own transaction (the rollback runs on every return) */
    const honest = async (path, door) => {
      await db.query("update public.hr_flags set enabled = true where key = 'inner_flame'");
      const h = await hunter(db, M, { minutesAgo: 6, level: 12, row: rowWith('weak_skeleton'), inv: { cooked_shrimp: 40 }, bag: [{ item: 'cooked_shrimp', qty: 40 }] });
      await stoke('full');
      const handed = await one(db, `select coalesce(jsonb_agg(f.item_id), '[]'::jsonb) from public.hr_flame_fuel f
                                     where not exists (select 1 from public.hr_trade_recipes r where r.inputs ? f.item_id)`);
      if (!handed.includes(FIRE) || handed.includes(KEPT)) return problems.push(`${path}: CONTROL: the read hands the fire ${JSON.stringify(handed)}, want ${FIRE} and not ${KEPT}`);
      const cap = Number(await one(db, 'select bank_cap from public.player_state where user_id = $1 and slot = 0', [UID]));
      const lines = (await q(db, 'select item_id from public.hunt_bag where session_id = $1 and qty_left > 0', [h.sid])).map((r) => r.item_id);
      await keepHome(db, UID, lines);   // locked, so a line that comes home takes its space (1970 sends the rest to Storage)
      /* the bag one space under its cap: Bones (the ground's kept drop, so it takes no new space), kinds the ground never drops, the lines */
      await db.query('delete from public.player_inventory where user_id = $1 and slot = 0', [UID]);
      await db.query('insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, $2, 1)', [UID, KEPT]);
      await db.query(`insert into public.player_inventory (user_id, slot, item_id, qty)
        select $1, 0, i.item_id, 1 from public.hr_items i where not (i.item_id = any ($2::text[])) order by i.item_id limit $3`,
        [UID, [KEPT, FIRE, ...lines], cap - 2 - lines.length]);
      await storageWith(db, UID, 0, [KEPT, FIRE]);
      if (await stacks() + lines.length !== cap - 1) return problems.push(`${path}: CONTROL: the bag holds ${await stacks()} kinds and ${lines.length} lines of ${cap}`);
      let paid = 0;
      const refusedWindows = [];
      for (let t = 60000; t <= 360000 && !(await ended(h.sid)); t += 60000) {
        const r = await M.HS.settleHunt({ exec, user: UID, slot: 0, grounds: groundsOf(M), atMs: h.from + t, ...door(h.sid) });
        if (!r || r.outcome !== 'paid') refusedWindows.push(`+${t} ms ${r && r.outcome}/${r && r.reason}`);
        else paid++;
      }
      const notProven = Number(await one(db, `select count(*) from public.hr_rejections where user_id = $1 and code = 'end_not_proven'`, [UID]));
      if (refusedWindows.length || notProven) {
        return problems.push(`${path}: an honest lit bag_full end was refused: ${refusedWindows.length} window(s) (${refusedWindows.slice(0, 2).join(', ')}), ${notProven} end_not_proven row(s)`);
      }
      const fire = (await q(db, 'select burned, units from public.hunt_flame where session_id = $1', [h.sid]))[0];
      if (!fire) return problems.push(`${path}: CONTROL: the lit hunt froze no fire (no hunt_flame row): the escape's case is not the one played`);
      const burned = Number(fire.burned && fire.burned[FIRE]) || 0;
      const left = Number(await one(db, 'select coalesce(sum(qty), 0) from public.player_inventory where user_id = $1 and slot = 0 and item_id = $2', [UID, FIRE]));
      if (!paid || !burned || left) return problems.push(`${path}: CONTROL: ${paid} window(s) paid, the fire took ${burned} ${FIRE}, the bag holds ${left} (want some burned to zero)`);
      const s = await snapshot(db, h.sid);
      if (s.session.end_reason !== 'bag_full' || s.session.forfeit) problems.push(`${path}: the hunt ended ${s.session.end_reason} (forfeit ${s.session.forfeit}), not bag_full`);
      if (await stacks() !== cap - 1) problems.push(`${path}: home from a bag the fire filled, it holds ${await stacks()} of ${cap} kinds (want ${cap - 1}: the fire holds the last)`);
      return 0;
    };
    for (const [path, door] of Object.entries(DOORS)) {
      try { await honest(path, door); } finally { await db.query('rollback'); await db.query('begin'); }
    }
    /* (b) FORGED, lit: nothing burns (stoke Off), the bag empty */
    await db.query("update public.hr_flags set enabled = true where key = 'inner_flame'");
    const h = await hunter(db, M, { minutesAgo: 4, level: 8, inv: {} });
    await stoke('off');
    const frozen = Number(await one(db, 'select count(*) from public.hunt_flame where session_id = $1', [h.sid]));
    await db.query('delete from public.player_inventory where user_id = $1 and slot = 0', [UID]);
    const r = await settleTo(db, M, h.from + 60000, { tamper: (commit) => { for (const m of commit.members) m.hunt.ended = { reason: 'bag_full', at: m.hunt.to }; } });
    if (frozen !== 1) problems.push(`forged: CONTROL: the lit hunt holds ${frozen} hunt_flame row(s), want 1 (the escape's case)`);
    else if (!r.res || r.res.ok === true || r.res.error !== 'end_not_proven') problems.push(`forged: a lit bag_full end with an empty bag answered ${JSON.stringify(r.res).slice(0, 200)}, want end_not_proven`);
    if (await ended(h.sid)) problems.push('forged: the forged bag_full end closed the hunt');
    return problems;
  }),
  /* ONE FULL BAG NEVER ENDS THE PARTY'S DAY (lane/bag-full-party; QA pass 18 P1-1, day 6: four heroes in under the default "If one comes
     home: All come home", seat 2's bag at 100 of 100 after 53 minutes, and the four came home: "Waited in town: 23 h 6 min"). The same
     party here, the leader's line unsaid (All come home, 1111), seat 2's bag one space under its cap in kinds the ground never drops: its
     hunt ends bag_full, and the other three hunt on to the span's end, kill on, and are told how seat 2's hunt ended (members[].ended).
     BOTH PATHS, the same rows: the tick's 90 s windows (the browser closed) and a player's irregular instants (the hunt viewed). Red before
     the fix: the three ended party_member_left at seat 2's boundary. */
  'BAG-CAP-PARTY': async (db, M) => inTx(db, async () => {
    const problems = [];
    const h = await hunter(db, M, { party: [{ ...STRONG }, { ...STRONG }, { ...STRONG }, { ...STRONG }] });
    const rule = (await q(db, 'select public.hr_party_leave_together_of(ps.user_id, 0, $2::uuid) b from public.player_state ps where ps.user_id = any($1::uuid[]) and ps.slot = 0', [UIDS, h.party])).map((r) => r.b);
    if (rule.length !== 4 || !rule.every((b) => b === true)) return [`CONTROL: the party's rule reads ${rule.join()} unsaid, want All come home on every seat`];
    const FULL = 2, uid = UIDS[FULL];
    const cap = Number(await one(db, 'select bank_cap from public.player_state where user_id = $1 and slot = 0', [uid]));
    const drops = ['rat', 'wolf'].flatMap((k) => M.MONSTERS[k].drops.map((d) => d.id));
    const lines = (await q(db, 'select item_id from public.hunt_bag where session_id = $1 and qty_left > 0', [h.sids[FULL]])).map((r) => r.item_id);
    await db.query('delete from public.player_inventory where user_id = $1 and slot = 0', [uid]);
    await db.query(`insert into public.player_inventory (user_id, slot, item_id, qty)
      select $1, 0, i.item_id, 1 from public.hr_items i where not (i.item_id = any ($2::text[])) order by i.item_id limit $3`, [uid, [...drops, ...lines], cap - 1 - lines.length]);
    await storageWith(db, uid, 0, drops);
    const stacks = Number(await one(db, 'select count(*) from public.player_inventory where user_id = $1 and slot = 0', [uid]));
    if (stacks + lines.length !== cap - 1) return [`CONTROL: seat ${FULL}'s bag holds ${stacks} kinds and ${lines.length} lines of ${cap}`];
    await db.query('savepoint bag_party');
    const go = async (cuts) => { await run(db, M, h.from, cuts, { user: UIDS[0] }); return Promise.all(h.sids.map((sid, i) => snapshot(db, sid, UIDS[i]))); };
    /* what each seat still hunting is told of the full bag's seat (its party view's members[].ended) */
    const toldOf = async () => (await Promise.all([0, 1, 3].map((i) => one(db,
      `select e->'ended'->>'why' from jsonb_array_elements(public.hr_hunt_party_view($1::uuid, 0)->'members') e where (e->>'seat')::int = $2`, [UIDS[i], FULL])))).join();
    const tick = await go(ticksOf(90000, SPAN_MS));
    const toldTick = await toldOf();
    await db.query('rollback to savepoint bag_party');
    const viewed = await go((from) => [from + 7001, from + 33333, from + 99999, from + 250001, from + 487000, from + 777777, from + 1000001, from + SPAN_MS]);
    const toldViewed = await toldOf();
    await db.query('rollback to savepoint bag_party');
    const ends = (r) => r.map((s, i) => i + ':' + (s.session.end_reason || 'open')).join(' ');
    if (tick[FULL].session.end_reason !== 'bag_full') return [...problems, `CONTROL: seat ${FULL} ended ${ends(tick)}, not bag_full (no drop reached the bag in ${SPAN_MS / 60000} min?)`];
    for (const [path, r, told] of [['the browser closed', tick, toldTick], ['the hunt viewed', viewed, toldViewed]]) {
      for (const i of [0, 1, 3]) {
        if (r[i].session.ended_at !== null) problems.push(`${path}: seat ${i} ended ${r[i].session.end_reason} beside a full bag (${ends(r)})`);
        else if (!(r[i].tally && r[i].tally.kills > r[FULL].tally.kills)) problems.push(`${path}: seat ${i} stopped killing with the full bag (kills ${r[i].tally && r[i].tally.kills} vs ${r[FULL].tally.kills})`);
      }
      if (told !== 'bag_full,bag_full,bag_full') problems.push(`${path}: the seats hunting on were told ${told} of seat ${FULL}, want bag_full`);
    }
    if (canon(tick) !== canon(viewed)) problems.push(`viewed and tick wrote different rows ${firstDiff(canon(tick), canon(viewed))}`);
    return problems;
  }),
  /* TWO WRITES NOTHING READS (2027-03-30-dead-writes.sql; hunt-path baseline 2026-11-10, finding 2). A settle journals no
     renown row and leaves the renown mark where it was, and it stores the collection counter (stat ev:loot:<item>) only
     while the `collection_log` switch is on for the account. The loot, the kill counters and the settle's own ledger rows
     land either way. BOTH PATHS: the browser closed (the tick's door) and the hunt viewed (the player's settle door). */
  'DEAD-WRITES': async (db, M) => inTx(db, async () => {
    const problems = [];
    const exec = makeExec(db);
    const DOORS = {
      'the browser closed': (sid) => ({ mode: 'tick', session: sid }),
      'the hunt viewed': () => ({ mode: 'settle', bucket: null, project: true, live: true }),
    };
    const num = async (sql) => Number(await one(db, sql, [UID]));
    const lootRows = () => q(db, `select substring(key from 9) as id, value from public.player_progress
                                   where user_id = $1 and slot = 0 and kind = 'stat' and period_key = '' and key like 'ev:loot:%'`, [UID]);
    const renownRows = () => num(`select count(*) from public.player_ledger where user_id = $1 and kind = 'renown'`);
    const mark = () => num('select coalesce(renown_high, 0) from public.player_state where user_id = $1 and slot = 0');
    const kills = () => num(`select coalesce(sum(value), 0) from public.player_progress where user_id = $1 and slot = 0 and key like 'ev:kill_monster:%'`);
    const valueRows = () => num(`select count(*) from public.player_ledger where user_id = $1 and kind = 'combat' and intent <> 'death'`);
    const bag = async () => Object.fromEntries((await q(db, 'select item_id, qty from public.player_inventory where user_id = $1 and slot = 0', [UID])).map((r) => [r.item_id, Number(r.qty)]));
    const drops = ['rat', 'wolf'].flatMap((k) => M.MONSTERS[k].drops.map((d) => d.id));
    const gained = (a, b) => Object.fromEntries(drops.map((id) => [id, (b[id] || 0) - (a[id] || 0)]).filter(([, n]) => n > 0));
    const flip = (scope) => db.query(`update public.hr_feature_switches set scope = $1, accounts = '{}' where switch_id = 'collection_log'`, [scope]);
    for (const [path, door] of Object.entries(DOORS)) {
      const h = await hunter(db, M, { minutesAgo: 9, level: 12 });
      const settle = async (t) => {
        const r = await M.HS.settleHunt({ exec, user: UID, slot: 0, grounds: groundsOf(M), atMs: h.from + t, ...door(h.sid) });
        if (!r || r.outcome !== 'paid') problems.push(`${path}: the window to +${t} ms answered ${r && r.outcome}/${r && r.reason}`);
      };
      // ── the switch OFF (as it ships) ──
      await flip('off');
      const mark0 = await mark(), bag0 = await bag();
      for (let t = 60000; t <= 240000; t += 60000) await settle(t);
      const bag1 = await bag();
      if (!(await kills() > 0) || !Object.keys(gained(bag0, bag1)).length || !(await valueRows() > 0)) {
        problems.push(`${path}: CONTROL: four minutes killed ${await kills()}, dropped ${JSON.stringify(gained(bag0, bag1))}, journalled ${await valueRows()} combat row(s)`);
      }
      const off = await lootRows();
      if (off.length) problems.push(`${path}: with collection_log off the settle stored ${off.length} loot counter row(s): ${JSON.stringify(off.slice(0, 3))}`);
      if (await renownRows() !== 0) problems.push(`${path}: the settle journalled ${await renownRows()} renown row(s)`);
      const score = await num('select public.hr_renown_of($1::uuid, 0)');
      if (!(score > mark0)) problems.push(`${path}: CONTROL: the hero scores ${score} against a mark of ${mark0}, so the old ratchet would not have moved either`);
      if (await mark() !== mark0) problems.push(`${path}: the renown mark moved ${mark0} -> ${await mark()}`);
      // ── the switch ON: the counter comes back, and counts exactly what dropped: what the hunt looted (the server's tally of what
      //    landed, before the cover sold any) and, on the lit company flame (1160-arm-inner-flame.sql), the Remains the fire took as
      //    they dropped (hunt_flame.burned: found, then burned). The bag's gain alone misses both. ──
      await flip('everyone');
      const looted = async () => (await one(db, 'select coalesce(loot, \'{}\'::jsonb) from public.hunt_session_tally where session_id = $1', [h.sid])) || {};
      const burned = async () => (await one(db, 'select coalesce(burned, \'{}\'::jsonb) from public.hunt_flame where session_id = $1', [h.sid])) || {};
      const tally1 = await looted(), burn1 = await burned();
      for (let t = 300000; t <= 480000; t += 60000) await settle(t);
      const want = gained(tally1, await looted()), fire = gained(burn1, await burned());
      for (const [id, n] of Object.entries(fire)) want[id] = (want[id] || 0) + n;
      const got = Object.fromEntries((await lootRows()).filter((r) => drops.includes(r.id)).map((r) => [r.id, Number(r.value)]));
      if (!Object.keys(want).length) problems.push(`${path}: CONTROL: nothing dropped in the four minutes with the switch on`);
      if (canon(got) !== canon(want)) problems.push(`${path}: with collection_log on the counter holds ${JSON.stringify(got)}, the hunt looted and burned ${JSON.stringify(want)}`);
      if (await renownRows() !== 0 || await mark() !== mark0) problems.push(`${path}: renown moved with the switch on (${await renownRows()} row(s), mark ${await mark()})`);
      const s = await snapshot(db, h.sid);
      if (s.session.end_reason || s.session.forfeit) problems.push(`${path}: the hunt ended ${s.session.end_reason} (forfeit ${s.session.forfeit})`);
      await db.query('rollback'); await db.query('begin');
    }
    return problems;
  }),
  /* EVERY END SENDS THE HERO HOME WHOLE (designer 2026-10-29: Pellow sat at 135/160 in town for four days and
     started his next hunt there). A Level-10 hero that walks in at 20 of 240 HP, eats nothing on the way, and ends by
     a Leave, stamina, supplies (heals_out) or gold (gold_out) is STORED at its full HP; the envelope the client draws
     reads full HP and full mana in town (src/session/character-sections.js heroVitalsOf, the HUD's one reader); and
     its next hunt enters full. BOTH PATHS: the browser closed (the tick's door) and the hunt viewed (the player's
     settle door, project + live, whose own answer is read too). The Leave is put at 4 s (hunt_sessions.leave_at, the
     column the engine ends on); the verb's own instant, the live horizon, is NO-DODGE's. */
  'HOME-WHOLE': async (db, M) => inTx(db, async () => {
    const problems = [];
    const { heroVitalsOf } = await import(pathToFileURL(join(ROOT, 'src/session/character-sections.js')).href);
    const exec = makeExec(db);
    const eat = (id) => [{ action: { type: 'consume', id }, conditions: [{ metric: 'self_hp_pct', op: 'lt', value: 99 }], join: 'and' }];
    const ENDS = {
      left: { ...WEAK, minutesAgo: 2, leaveMs: 4000 },
      stamina: { ...WEAK, minutesAgo: 2, stamina: 3 * 2000 },
      heals_out: { ...WEAK, minutesAgo: 2, options: { on_empty: 'end', slots: eat('cooked_shrimp') },
        inv: { cooked_shrimp: 1 }, bag: [{ item: 'cooked_shrimp', qty: 1, essential: true }] },
      gold_out: { ...WEAK, minutesAgo: 2, options: { on_empty: 'switch', slots: eat('salted_shrimp') } },
    };
    const DOORS = {
      'the browser closed': { door: (sid) => ({ mode: 'tick', session: sid }), cuts: [90000] },
      'the hunt viewed': { door: () => ({ mode: 'settle', bucket: null, project: true, live: true }), cuts: [12345, 30000] },
    };
    /* What the client draws from an envelope: HP and mana, each against its maximum. */
    const drawn = (env) => heroVitalsOf({ read: (k) => (env ? env[k] : undefined) });
    for (const [why, fx] of Object.entries(ENDS)) {
      const h = await hunter(db, M, fx);
      if (fx.leaveMs) await db.query(`update public.hunt_sessions set leave_at = to_timestamp($2::bigint / 1000.0) where id = $1`, [h.sid, h.from + fx.leaveMs]);
      const vit = await one(db, 'select public.hr_vitals_of($1::uuid, 0)', [UID]);
      const maxHp = Number(vit.max_hp); const maxMana = Number(vit.max_mana);
      if (!(Number(await one(db, 'select hp from public.player_state where user_id = $1 and slot = 0', [UID])) < maxHp * 0.2)) {
        problems.push(`${why}: CONTROL: the hero did not walk in hurt`); continue;
      }
      await db.query('savepoint home_whole');
      for (const [path, d] of Object.entries(DOORS)) {
        const door = d.door(h.sid);
        let answer = null;
        for (const c of d.cuts) {
          const r = await M.HS.settleHunt({ exec, user: UID, slot: 0, grounds: groundsOf(M), atMs: h.from + c, ...door });
          if (!r || r.outcome !== 'paid') { problems.push(`${why} (${path}): the window to +${c} ms answered ${r && r.outcome}/${r && r.reason}`); break; }
          answer = r;
          if (r.ended) break;
        }
        const s = await snapshot(db, h.sid);
        if (s.session.end_reason !== why) { problems.push(`${why} (${path}): CONTROL: the hunt ended ${s.session.end_reason}`); await db.query('rollback to savepoint home_whole'); continue; }
        if (s.hp !== maxHp) problems.push(`${why} (${path}): the hero is stored at ${s.hp} of ${maxHp} HP in town, not full`);
        const envs = [['the envelope', await one(db, 'select public.hr_state_of($1::uuid, 0)', [UID])]];
        if (door.project) envs.push(['the settle\'s own answer', answer && answer.body]);
        for (const [label, env] of envs) {
          const v = drawn(env);
          if (v.hunting || v.hp !== maxHp || v.hpMax !== maxHp || v.mana !== maxMana || v.manaMax !== maxMana) {
            problems.push(`${why} (${path}): ${label} draws HP ${v.hp}/${v.hpMax}, mana ${v.mana}/${v.manaMax} in town (hunting ${v.hunting}), not full (${maxHp} HP, ${maxMana} mana)`);
          }
        }
        /* The next hunt starts fresh. */
        await asUser(db, UID);
        const e = await one(db, `select public.hr_hunt_enter(0, 'mill_cellar', '[]'::jsonb, 0, null, $1::uuid)`, [idem()]);
        await db.query(`select set_config('request.jwt.claim.sub', '', true)`);
        if (!e || e.ok !== true) problems.push(`${why} (${path}): the next hunt was refused ${JSON.stringify(e).slice(0, 200)}`);
        else {
          const v = drawn(await one(db, 'select public.hr_state_of($1::uuid, 0)', [UID]));
          if (!v.hunting || v.hp !== maxHp || v.mana !== maxMana) problems.push(`${why} (${path}): the next hunt enters at HP ${v.hp}/${v.hpMax}, mana ${v.mana}/${v.manaMax}, not full`);
        }
        await db.query('rollback to savepoint home_whole');
      }
      await db.query('rollback'); await db.query('begin');
    }
    return problems;
  }),
  /* A FORFEIT COMES HOME FULL TOO (2027-02-11-forfeit-home-whole.sql). Six refused windows end the hunt with no engine
     (nothing of the window is credited), so the rule above needs its own write: stored HP, the envelope's HP and mana,
     and the next hunt, on BOTH doors: the browser closed (the tick) and the hunt viewed (the player's settle). */
  'FORFEIT-HOME-WHOLE': async (db, M) => inTx(db, async () => {
    const problems = [];
    const { heroVitalsOf } = await import(pathToFileURL(join(ROOT, 'src/session/character-sections.js')).href);
    const drawn = (env) => heroVitalsOf({ read: (k) => (env ? env[k] : undefined) });
    const exec = makeExec(db);
    const DOORS = {
      'the browser closed': { mode: 'tick', project: null },
      'the hunt viewed': { mode: 'settle', project: { user: UID, slot: 0 } },
    };
    for (const [path, door] of Object.entries(DOORS)) {
      const h = await hunter(db, M, { ...WEAK, minutesAgo: 2 });
      const vit = await one(db, 'select public.hr_vitals_of($1::uuid, 0)', [UID]);
      const maxHp = Number(vit.max_hp); const maxMana = Number(vit.max_mana);
      if (!(Number(await one(db, 'select hp from public.player_state where user_id = $1 and slot = 0', [UID])) < maxHp * 0.2)) {
        problems.push(`${path}: CONTROL: the hero did not walk in hurt`); await db.query('rollback'); await db.query('begin'); continue;
      }
      let r = null;
      for (let i = 0; i < 6 && !r?.forfeit; i++) {
        const plan = await M.HS.readHuntSettle({ exec, user: UID, slot: 0, grounds: groundsOf(M), atMs: h.from + 30000 }, door.mode);
        if (plan.answer) { problems.push(`${path}: refusal ${i + 1} was not offered: ${JSON.stringify(plan.answer).slice(0, 200)}`); break; }
        const p = await M.HS.proposeHuntSettle(plan, plan.toMs, 0);
        p.commit.members[0].delta.journal.meta.kills = 100000;
        r = await M.HS.commitHuntSettle(exec, { ...p.commit, project: door.project });
      }
      const s = await snapshot(db, h.sid);
      if (!s.session.ended_at || !r?.forfeit) problems.push(`${path}: CONTROL: six refusals did not forfeit: ${JSON.stringify(r).slice(0, 200)}`);
      if (s.hp !== maxHp) problems.push(`${path}: a forfeited hero is stored at ${s.hp} of ${maxHp} HP in town, not full`);
      const v = drawn(await one(db, 'select public.hr_state_of($1::uuid, 0)', [UID]));
      if (v.hunting || v.hp !== maxHp || v.hpMax !== maxHp || v.mana !== maxMana || v.manaMax !== maxMana) {
        problems.push(`${path}: the envelope draws HP ${v.hp}/${v.hpMax}, mana ${v.mana}/${v.manaMax} in town (hunting ${v.hunting}), not full (${maxHp} HP, ${maxMana} mana)`);
      }
      await asUser(db, UID);
      const e = await one(db, `select public.hr_hunt_enter(0, 'mill_cellar', '[]'::jsonb, 0, null, $1::uuid)`, [idem()]);
      await db.query(`select set_config('request.jwt.claim.sub', '', true)`);
      if (!e || e.ok !== true) problems.push(`${path}: the next hunt was refused ${JSON.stringify(e).slice(0, 200)}`);
      else {
        const n = drawn(await one(db, 'select public.hr_state_of($1::uuid, 0)', [UID]));
        if (!n.hunting || n.hp !== maxHp || n.mana !== maxMana) problems.push(`${path}: the next hunt enters at HP ${n.hp}/${n.hpMax}, mana ${n.mana}/${n.manaMax}, not full`);
      }
      await db.query('rollback'); await db.query('begin');
    }
    return problems;
  }),
  /* A FORFEIT RUNS THE HERO'S PLAN (2027-05-29-forfeit-plan.sql; Andy 2026-11-19: "Finishing tower didn't restart the crafting I was doing").
     A forfeit ends the seat `server`, an automatic end (hr_hunt_end_reasons.resumes), so the hunt's frozen plan runs as after any other:
     here the default, back to the town job the hero had at Enter (the hearth's fuel run, the one the cut keeps). Andy's four ended that
     way and three "back to the job" seats stayed idle (after_done null). BOTH DOORS: the browser closed (the tick) and the hunt viewed (the player's settle). */
  'FORFEIT-PLAN': async (db, M) => inTx(db, async () => {
    const problems = [];
    const exec = makeExec(db);
    const DOORS = {
      'the browser closed': { mode: 'tick', project: null },
      'the hunt viewed': { mode: 'settle', project: { user: UID, slot: 0 } },
    };
    for (const [path, door] of Object.entries(DOORS)) {
      const h = await hunter(db, M, hearth({ ...WEAK, minutesAgo: 2 }));
      let r = null;
      for (let i = 0; i < 6 && !r?.forfeit; i++) {
        const plan = await M.HS.readHuntSettle({ exec, user: UID, slot: 0, grounds: groundsOf(M), atMs: h.from + 30000 }, door.mode);
        if (plan.answer) { problems.push(`${path}: refusal ${i + 1} was not offered: ${JSON.stringify(plan.answer).slice(0, 200)}`); break; }
        const p = await M.HS.proposeHuntSettle(plan, plan.toMs, 0);
        p.commit.members[0].delta.journal.meta.kills = 100000;
        r = await M.HS.commitHuntSettle(exec, { ...p.commit, project: door.project });
      }
      const s = await one(db, `select jsonb_build_object('end', h.end_reason, 'forfeit', h.forfeit, 'done', h.after_done,
          'active', ps.active_kind || ':' || coalesce(ps.active_id, ''),
          'resumes', (select count(*) from public.player_ledger l where l.session_id = h.id and l.intent = 'resume'))
        from public.hunt_sessions h join public.player_state ps on ps.user_id = h.user_id and ps.slot = h.slot where h.id = $1`, [h.sid]);
      if (!r?.forfeit || !s || s.end !== 'server' || s.forfeit !== true) problems.push(`${path}: CONTROL: six refusals did not forfeit the hunt server: ${JSON.stringify([r, s]).slice(0, 300)}`);
      else if (!s.done || s.done.state !== 'resumed' || s.done.kind + ':' + s.done.id !== HEARTH || s.active !== HEARTH || Number(s.resumes) !== 1) {
        problems.push(`${path}: a forfeited hunt's plan came to ${JSON.stringify(s.done)} with the hero ${s.active} (${s.resumes} resume rows), not back to ${HEARTH} once`);
      }
      await db.query('rollback'); await db.query('begin');
    }
    return problems;
  }),
  STAMINA: async (db, M) => inTx(db, async () => {
    const problems = [];
    const { sid, from } = await hunter(db, M, { ...STRONG, stamina: 30 * 2000 });
    /* 3603-first-return.sql fills a new hero's Stamina once, at its first long hunt's end: this one has had it, so what the settle wrote is what is read */
    await db.query(`insert into public.account_kits (user_id, grant_key, slot, set_id) values ($1, 'return:0', 0, null) on conflict do nothing`, [UID]);
    /* 1536-best-with-the-end.sql: the settle that ends the hunt already holds its new best (this transaction is still open, so a fold left to the commit has not
       run): the hunt is made long enough to count and an older best stands to be beaten. */
    await db.query(`update public.hunt_sessions set entered_at = entered_at - interval '15 minutes' where id = $1`, [sid]);
    await db.query(`insert into public.hunt_bests (user_id, slot, hunt_id, mode, xp_h, xp_session, balance_h, balance_session, supply_h)
                    select user_id, slot, hunt_id, 'solo', 1, gen_random_uuid(), -1000000, gen_random_uuid(), 0 from public.hunt_sessions where id = $1`, [sid]);
    await run(db, M, from, ticksOf(90000, SPAN_MS));
    const latest = await one(db, `select public.hr_hunt_bests_view($1::uuid, 0)->'latest'`, [UID]);
    if (!latest || latest.session !== sid || latest.prev !== 1 || !(latest.xp_h > 1)) problems.push(`the settle that ended the hunt says its best is ${JSON.stringify(latest)}`);
    const s = await snapshot(db, sid);
    if (s.session.end_reason !== 'stamina' || Number(s.stamina) !== 0) problems.push(`a 30-swing pool ended ${s.session.end_reason} at ${s.stamina}`);
    /* 1533-lifetime-hunting.sql: one hunt more in the hero's life, its minute on the ground. 1532-hunt-report-numbers.sql: every creature it killed is one
       it had never killed. (BOTH-PATH compares both facts between the browser closed and a player's instants: they are in its snapshot.) */
    const life = { hunts: Number(s.stats['stat:life:hunts:']), ms: Number(s.stats['stat:life:hunt_ms:']) }, onGround = Date.parse(s.session.ended_at) - from;
    if (life.hunts !== 1 || life.ms !== onGround || !(onGround > 0)) problems.push(`a hunt of ${onGround} ms counts ${JSON.stringify(life)}`);
    const slain = Object.keys(s.stats).filter((k) => /^stat:ev:kill_monster:.*:$/.test(k) && !/_called:$/.test(k)).map((k) => k.slice(21, -1)).sort();
    if (!slain.length || slain.join() !== s.tally.first_kills.join()) problems.push(`a new hero killed ${slain} and its first kills read ${s.tally.first_kills}`);
    /* the list is by id, whichever settle a creature fell in: two more fall here, the later one first (GitHub run 50998335053: the hunt viewed and the
       browser closed kept the same creatures in another order) */
    await db.query(`insert into public.player_progress (user_id, slot, kind, key, period_key, value, state)
                    values ($1, 0, 'stat', 'ev:kill_monster:zz_probe', '', 1, 'active'), ($1, 0, 'stat', 'ev:kill_monster:aa_probe', '', 1, 'active')`, [UID]);
    const listed = (await snapshot(db, sid)).tally.first_kills, byId = ['aa_probe', ...slain, 'zz_probe'];
    if (listed.join() !== byId.join()) problems.push(`the first kills read ${listed}, not by id: ${byId}`);
    /* The cap at the window follows premium: the engine read hands 8 h free, 12 h premium. */
    await db.query('rollback'); await db.query('begin');
    const free = await hunter(db, M, STRONG);
    const rf = await one(db, `select (public.hr_hunt_instance_read($1::uuid, 0)->'members'->0->'session'->>'stamina_max_ms')::bigint`, [UID]);
    await db.query(`select public.hr_premium_grant($1, 0, now() + interval '1 day', 'probe')`, [UID]);
    const rp = await one(db, `select (public.hr_hunt_instance_read($1::uuid, 0)->'members'->0->'session'->>'stamina_max_ms')::bigint`, [UID]);
    if (Number(rf) !== M.HSD.STAMINA_MAX_MS.free || Number(rp) !== M.HSD.STAMINA_MAX_MS.premium) problems.push(`the read's caps are ${rf} free / ${rp} premium`);
    /* A tampered pool is refused (undrained: the window's paid time not taken off). */
    const t = await settleTo(db, M, free.from + 120000, { tamper: (c) => { c.members[0].hunt.stamina += 100000; } });
    if (!t.res || t.res.error !== 'bad_stamina') problems.push(`an undrained pool answered ${JSON.stringify(t.res).slice(0, 200)}`);
    return problems;
  }),
  RESUME: async (db, M) => inTx(db, async () => {
    const problems = [];
    const { sid, from } = await hunter(db, M, hearth({ ...STRONG, stamina: 10 * 2000 }));
    await run(db, M, from, ticksOf(90000, 120000));
    const s = await snapshot(db, sid);
    if (s.session.end_reason !== 'stamina' || s.active !== HEARTH) problems.push(`an automatic end left the character ${s.active} after ${s.session.end_reason}`);
    /* ENTER STOPS BURYING, like fishing (Andy live 10-21: "burying locks an action"): ONE hunt_enter intent with a
       bury running enters the hunt (hunter throws on a refusal), the bury yields, journalled with what it was. */
    await db.query('rollback'); await db.query('begin');
    const b = await hunter(db, M, { ...STRONG, running: { kind: 'artisan', id: 'fuel_bones' } });
    const yielded = await one(db, `select l.meta from public.player_ledger l where l.user_id = $1 and l.intent = 'activity_yield' order by l.id desc limit 1`, [UID]);
    const st = await one(db, 'select active_kind from public.player_state where user_id = $1 and slot = 0', [UID]);
    if (!b.sid || st === 'artisan') problems.push(`Enter left the hero burying (${st})`);
    if (!yielded || yielded.kind !== 'artisan' || yielded.id !== 'fuel_bones') problems.push(`the bury's stop was not journalled: ${JSON.stringify(yielded)}`);
    /* A BENCH RESUMES FOR THE COUNT IT HAD LEFT WHEN THE HUNT STARTED (Tyler 2026-11-15, "Yes, resume them";
       2027-04-24-bench-resume.sql). It replaces his 2026-10-31 "bench jobs dont" (2027-02-15-panel-truth.sql §2: no bench
       resumed, because a resume had no count and one "Burn all 15" before an 11 h hunt burned that hunt's 1,954 Bones).
       Now Enter remembers the count: the smaller of the run's own ("Burn N"; "Burn all" is the bag plus Storage at its start,
       counted by the server, 1080-job-busy-truth.sql §3) and what the bag plus Storage could make then. Only a bench that
       was RUNNING at Enter resumes, for exactly that count, so never the hunt's loot.
       Dry at Enter, emptied by the end, or not running at Enter (a stale count from an older hunt included): idle, and the
       journal says why. The engine then spends exactly the count (the stop settles the run first, set-activity.js).
       BOTH PATHS, the same rows: the browser closed (the tick's door) and the hunt viewed (the player's door). */
    const need = await one(db, `select public.hr_hearth_fuel_of('fuel_pithwood')`);   // the bench is cut (1079): a hearth run is the one artisan run left
    if (need !== 'pithwood') return [...problems, 'CONTROL: hr_hearth_fuel_of does not name fuel_pithwood\'s one fuel'];
    const IN = need; const NEED = 1;
    const BENCH = { kind: 'artisan', id: 'fuel_pithwood' };
    const stock = async () => Number(await one(db, `select (coalesce((select qty from public.player_inventory where user_id = $1 and slot = 0 and item_id = $2), 0)
                                                        + coalesce((select qty from public.account_bank where user_id = $1 and item_id = $2), 0))::text`, [UID, IN]));
    /* `count`: the run's own ("All" = none sent: the server counts it at the start); `bag` / `storage`: actions of stock
       from the start; `loot`: actions landed in the bag during the hunt; `spent`: the stock is gone by the end; `enter`: the
       count Enter must remember; `want`: the count the end must resume with (none: idle, with `why`). */
    const CASES = [
      { tag: 'a counted run, stocked', count: 7, bag: 20, enter: 7, want: 7, swap: true },
      { tag: 'All, and the hunt looted more', count: null, bag: 3, storage: 2, loot: 50, enter: 5, want: 5 },
      { tag: 'a count past the stock', count: 30, bag: 4, loot: 50, enter: 4, want: 4 },
      /* (skills-from-storage.mjs SS-7's, moved here when the bench left) the fuel held in Storage alone: counted at Enter, resumed at the end */
      { tag: 'the fuel in Storage only', count: 4, bag: 0, storage: 4, enter: 4, want: 4 },
      { tag: 'dry at Enter, the hunt looted some', count: null, bag: 0, loot: 50, enter: null, want: null, why: 'no_count' },
      { tag: 'stocked at Enter, gone by the end', count: 5, bag: 5, spent: true, enter: 5, want: null, why: 'dry' },
      { tag: 'not running at Enter, a full bag and an old count', idle: true, stale: 9, bag: 20, enter: null, want: null, why: 'no_count' },
    ];
    const doors = { closed: (sid) => ({ mode: 'tick', session: sid }), viewed: () => ({ mode: 'settle', bucket: null, project: true, live: true }) };
    const wrote = {};
    for (const [path, door] of Object.entries(doors)) {
      for (const c of CASES) {
        await db.query('rollback'); await db.query('begin');
        const tag = `${path}, ${c.tag}`;
        const h = await hunter(db, M, { ...DOOMED, inv: c.bag ? { [IN]: c.bag * NEED } : {}, bank: c.storage ? { [IN]: c.storage * NEED } : {},
          ...(c.idle ? { lastActivity: { ...BENCH, left: c.stale } } : { running: { ...BENCH, left: c.count } }) });
        const atEnter = await one(db, 'select last_activity_left from public.player_state where user_id = $1 and slot = 0', [UID]);
        if ((atEnter ?? null) !== c.enter) problems.push(`${tag}: Enter remembered ${atEnter} left, not ${c.enter}`);
        if (c.swap) {
          /* a change of ground keeps what the hunt's START remembered: hr_hunt_swap's own pointer write, hunt to hunt */
          await db.query(`select public.hr_hunt_point($1::uuid, 0, 'mill_cellar')`, [UID]);
          const kept = await one(db, 'select last_activity_left from public.player_state where user_id = $1 and slot = 0', [UID]);
          if ((kept ?? null) !== c.enter) problems.push(`${tag}: a change of ground left ${kept} remembered, not ${c.enter}`);
        }
        if (c.loot) {
          await db.query(`insert into public.player_inventory as pi (user_id, slot, item_id, qty) values ($1, 0, $2, $3)
                          on conflict (user_id, slot, item_id) do update set qty = pi.qty + excluded.qty`, [UID, IN, c.loot * NEED]);
        }
        if (c.spent) {
          await db.query('delete from public.player_inventory where user_id = $1 and slot = 0 and item_id = $2', [UID, IN]);
          await db.query('delete from public.account_bank where user_id = $1 and item_id = $2', [UID, IN]);
        }
        const exec = makeExec(db);
        for (const t of ticksOf(90000, SPAN_MS)(h.from)) {
          const r = await M.HS.settleHunt({ exec, user: UID, slot: 0, grounds: groundsOf(M), atMs: t, ...door(h.sid) });
          if (!r || r.outcome !== 'paid' || await one(db, 'select ended_at is not null from public.hunt_sessions where id = $1', [h.sid])) break;
        }
        const s = await snapshot(db, h.sid);
        if (s.session.end_reason !== 'died') { problems.push(`${tag}: CONTROL: the doomed hero's hunt ended ${s.session.end_reason}`); continue; }
        const res = await one(db, `select meta from public.player_ledger where session_id = $1 and intent = 'resume'`, [h.sid]);
        const left = await one(db, 'select active_left from public.player_state where user_id = $1 and slot = 0', [UID]);
        const ended = (s.events || []).find((e) => e[0] === 'ended');
        const ev = ended && ended[2] ? ended[2].resume : undefined;
        wrote[c.tag] = { ...wrote[c.tag], [path]: JSON.stringify([s.active, left ?? null, res && { ...res, at: null }, ev && { ...ev, at: null }]) };
        if (c.want === null) {
          if (s.active !== 'idle:') problems.push(`${tag}: the death left the hero ${s.active}, not idle`);
          if (!res || res.resumed !== false || res.id !== 'fuel_pithwood' || res.why !== c.why || 'left' in res) problems.push(`${tag}: the resume journalled ${JSON.stringify(res)}, wanted a refusal saying ${c.why}`);
          if (ev !== null) problems.push(`${tag}: the ended event's resume is ${JSON.stringify(ev)}, not null`);
          continue;
        }
        if (s.active !== 'artisan:fuel_pithwood' || left !== c.want) problems.push(`${tag}: the death left the hero ${s.active} with ${left} left, not cooking with ${c.want}`);
        if (!res || res.resumed !== true || res.id !== 'fuel_pithwood' || res.left !== c.want || 'why' in res) problems.push(`${tag}: the resume journalled ${JSON.stringify(res)}, wanted ${c.want} left`);
        if (!ev || ev.kind !== 'artisan' || ev.id !== 'fuel_pithwood' || ev.left !== c.want) problems.push(`${tag}: the ended event's resume is ${JSON.stringify(ev)}`);
        /* what the engine reads the run's count from (envelope.js activeLeft) */
        const shown = (await one(db, 'select public.hr_state_of($1::uuid, 0)', [UID]))?.bench_run?.left ?? null;
        if (shown !== c.want) problems.push(`${tag}: the bench_run section says ${shown} left, not ${c.want}`);
        /* THE ENGINE SPENDS EXACTLY THAT: the hero came home minutes ago; stopping the bench settles its run first. */
        const before = await stock();
        await db.query('delete from public.hr_rate_counters');
        const stop = await M.SA.runSetActivity({ exec, user: UID, slot: 0, intentId: idem(), activity: { kind: 'idle' } });
        const used = before - await stock();
        const after = await one(db, `select active_kind || ':' || coalesce(active_left::text, '') from public.player_state where user_id = $1 and slot = 0`, [UID]);
        if (!stop || stop.status !== 200) problems.push(`${tag}: stopping the resumed bench answered ${stop && stop.status} ${JSON.stringify(stop && stop.body).slice(0, 240)}`);
        else if (used !== c.want * NEED) problems.push(`${tag}: the resumed bench spent ${used} ${IN} of the ${before} held, not the ${c.want * NEED} it had left at Enter`);
        if (after !== 'idle:') problems.push(`${tag}: the stopped bench reads ${after}, not idle with no count`);
      }
    }
    for (const c of CASES) {
      const w = wrote[c.tag] || {};
      if (w.closed !== w.viewed) problems.push(`${c.tag}: the two doors wrote different rows: closed ${w.closed} / viewed ${w.viewed}`);
    }
    return problems;
  }),
  /* A SECOND APPLY OF 2027-04-24-bench-resume.sql IS BYTE-IDENTICAL: its §0 accepts its own post-images, its one anchored
     edit of hr_hunt_apply_member is skipped on its marker, the column and its range are already there. Judged AS OF the
     file (PARTY-LEAVE-IDEM's move): the chain is booted TO it and carries over from `main` every body no LATER file authors. */
  'RESUME-IDEM': async (main) => {
    const FILE = '2027-04-24-bench-resume.sql';
    const SIGS = [AM, HR, RP, AL, BM, LN, 'public.hr_resume_has_inputs(uuid,integer,text,text)'];
    const order = loadApplyOrder(ROOT).order;
    const later = order.slice(order.indexOf(FILE) + 1).map((f) => readFileSync(join(ROOT, 'supabase', 'migrations', f), 'utf8'));
    const authoredLater = (sig) => {
      const fn = sig.slice('public.'.length, sig.indexOf('('));
      const re = new RegExp('create\\s+or\\s+replace\\s+function\\s+(?:public\\.)?' + fn + '\\s*\\(|pg_get_functiondef\\(\\s*\'(?:public\\.)?' + fn + '\\(', 'i');
      return later.some((t) => re.test(t));
    };
    const { bootReplay } = await import('./schema-replay.mjs');
    const { db } = await bootReplay({ upTo: FILE });
    try {
      return await inTx(db, async () => {
        for (const sig of SIGS) {
          if (authoredLater(sig)) continue;
          await db.exec(String(await one(main, 'select pg_get_functiondef($1::regprocedure)', [sig])));
        }
        if (AS_OF_PLANT) {
          const d = String(await one(db, 'select pg_get_functiondef($1::regprocedure)', [AS_OF_PLANT.fn])).split(String.fromCharCode(13)).join('');
          if (d.split(AS_OF_PLANT.find).length !== 2) { AS_OF_PLANT.missed = true; return ['HARNESS: the plant\'s anchor is not in the body as of the file']; }
          await db.exec(d.replace(AS_OF_PLANT.find, () => AS_OF_PLANT.replace));
        }
        const shape = async () => JSON.stringify({
          bodies: await Promise.all(SIGS.map((s) => one(db, `select md5(replace(prosrc, chr(13), '')) || ':' || coalesce(array_to_string(proacl, ','), '') from pg_proc where oid = $1::regprocedure`, [s]))),
          column: await q(db, `select data_type, is_nullable, column_default from information_schema.columns where table_schema = 'public' and table_name = 'player_state' and column_name = 'last_activity_left'`),
          range: await q(db, `select conname, pg_get_constraintdef(oid) as def from pg_constraint where conrelid = 'public.player_state'::regclass and conname = 'player_state_last_activity_left_range'`),
          trigger: await q(db, `select pg_get_triggerdef(oid) as def, tgenabled from pg_trigger where tgrelid = 'public.player_state'::regclass and tgname = 'hr_last_activity_note'`),
        });
        const before = await shape();
        if (!before.includes('"data_type":"integer"') || !before.includes('player_state_last_activity_left_range')) return [`CONTROL: the replayed chain carries no count column: ${before.slice(0, 300)}`];
        const sql = readFileSync(join(ROOT, 'supabase', 'migrations', FILE), 'utf8').replace(/\r\n/g, '\n');
        try { await db.exec(sql); } catch (e) { return [`the second apply RAISED: ${String(e.message).split('\n')[0]}`]; }
        const after = await shape();
        return after === before ? [] : [`the second apply moved ${firstDiff(before, after)}`];
      });
    } finally { await db.close?.(); }
  },
  /* WHEN THE HUNT ENDS (Tyler 2026-11-15: "an itinerary of sorts where a player picks a hunt and picks what they want to do
     when the hunt finishes"; 2027-04-25-hunt-itinerary.sql). The hero's choice is stored by the real verb, frozen on the hunt at
     Enter and run when the hunt ends on its own: back to the job (the default), wait in town, or train a skill at the yard at
     the SERVER's price, once. Each choice through a death on BOTH PATHS, the same rows: the browser closed (the tick's door)
     and the hunt viewed (the player's door); the training start is the minute's sweep either way.
     THE REAL STOP: the client ends a hero's job a moment before Enter (set_activity idle, the edge's own code here), so the
     bench cases stop it that way: the count the run had at that Stop is what comes back, and the engine spends exactly it.
     A run the engine itself finished in that last collect is not picked up. */
  ITINERARY: async (db, M) => inTx(db, async () => {
    const problems = [];
    const need = await one(db, `select public.hr_hearth_fuel_of('fuel_pithwood')`);   // the bench is cut (1079): a hearth run is the one artisan run left
    if (need !== 'pithwood') return ['CONTROL: hr_hearth_fuel_of does not name fuel_pithwood\'s one fuel'];
    const IN = need; const NEED = 1;
    const exec = makeExec(db);
    const stock = async () => Number(await one(db, `select (coalesce((select qty from public.player_inventory where user_id = $1 and slot = 0 and item_id = $2), 0)
                                                        + coalesce((select qty from public.account_bank where user_id = $1 and item_id = $2), 0))::text`, [UID, IN]));
    const pick = async (uid, choice, skill) => {
      await asUser(db, uid);
      await db.query('delete from public.hr_rate_counters');
      const r = await one(db, 'select public.hr_hunt_after_set(0, $1, $2, $3::uuid)', [choice, skill, idem()]);
      await db.query(`select set_config('request.jwt.claim.sub', '', true)`);
      return r;
    };
    const sweep = async () => { await db.query('delete from public.hr_rate_counters'); return Number(await one(db, 'select public.hr_hunt_after_sweep(50)')); };
    const fee = async (skill) => Number(await one(db, `select public.hr_training_fee(public.hr_skill_level($2, coalesce((select xp from public.player_skills
        where user_id = $1 and slot = 0 and skill_id = $2), 0)))::text`, [UID, skill]));
    /* The yard takes a hero from Level 10 (hr_training_rules.min_level); this one still dies on the ghoul ground, and the death's
       share leaves it over the gate. */
    const TEN = { ...DOOMED, level: 12 };
    /* `stop`: the bench run the hero is on, ended by the client's own Stop before Enter (`count`, `ago` minutes of unpaid work
       for that last collect). `pick`: [choice, skill] sent through the verb (none: never picked). `want`: what came of the
       hunt's choice. */
    const CASES = [
      { tag: 'never picked, the bench stopped for the hunt', hero: { ...DOOMED, inv: { [IN]: 20 * NEED } }, stop: { count: 7 }, loot: 50,
        want: { choice: 'job', state: 'resumed', active: 'artisan:fuel_pithwood', left: 7 } },
      { tag: 'never picked, the last collect finished the run', hero: { ...DOOMED, inv: { [IN]: 20 * NEED } }, stop: { count: 2, ago: 30 }, loot: 50,
        want: { choice: 'job', state: 'waited', why: 'no_count', active: 'idle:' }, once: true },
      { tag: 'never picked, the hearth burning at Enter', hero: hearth(DOOMED, 6),
        want: { choice: 'job', state: 'resumed', active: HEARTH, left: 6 } },
      { tag: 'wait in town', hero: hearth(DOOMED), pick: ['wait', null],
        want: { choice: 'wait', state: 'waited', why: 'chose_wait', active: 'idle:' } },
      /* this hero has a town job too: the choice is the yard, so the job is not what it goes back to */
      { tag: 'train, gold for the hour', hero: hearth({ ...TEN, gold: 5000 }), pick: ['train', 'melee'],
        want: { choice: 'train', skill: 'melee', state: 'started', active: 'combat:training_yard_melee' } },
      { tag: 'train, too little gold', hero: { ...TEN, gold: 0 }, pick: ['train', 'melee'],
        want: { choice: 'train', skill: 'melee', state: 'waited', why: 'insufficient_gold', active: 'idle:' } },
      { tag: 'train, under the yard\'s Level', hero: { ...DOOMED, gold: 5000 }, pick: ['train', 'melee'],
        want: { choice: 'train', skill: 'melee', state: 'waited', why: 'low_level', active: 'idle:' }, once: true },
      { tag: 'train, but the player started a job first', hero: { ...TEN, gold: 5000, inv: { [IN]: 6 * NEED } }, pick: ['train', 'melee'], moved: true,
        want: { choice: 'train', skill: 'melee', state: 'waited', why: 'moved_on', active: HEARTH }, once: true },
      /* the job the player took is a TRADE job (1073): its hero's pointer stays idle, so the yard's own door says why (1080's splice) */
      { tag: 'train, but the player took a trade job first', hero: { ...TEN, gold: 5000 }, pick: ['train', 'melee'], moved: 'trade',
        want: { choice: 'train', skill: 'melee', state: 'waited', why: 'trade_job_open', active: 'idle:' } },
    ];
    /* the player's trade job: the first recipe the server quotes for one, its inputs in Storage, started through the real verb at the quote */
    const tradeJob = async () => {
      await db.query(`insert into public.account_bank (user_id, item_id, qty) select distinct $1::uuid, e.key, 5000 from public.hr_trade_recipes r, jsonb_object_keys(r.inputs) e(key)
                      on conflict (user_id, item_id) do update set qty = 5000`, [UID]);
      for (const { recipe } of await q(db, 'select recipe from public.hr_trade_recipes order by band, recipe')) {
        const quote = await one(db, 'select public.hr_trade_job_quote($1, 0, $2, 1)', [UID, recipe]);
        if (!quote || quote.ok !== true) continue;
        await asUser(db, UID);
        await db.query('delete from public.hr_rate_counters');
        const r = await one(db, 'select public.hr_trade_job_start(0, $1, 1, $2::bigint, $3::uuid)', [recipe, quote.fee, idem()]);
        await db.query("select set_config('request.jwt.claim.sub', '', true)");
        if (r && r.ok === true) return recipe;
      }
      return null;
    };
    const doors = { closed: (sid) => ({ mode: 'tick', session: sid }), viewed: () => ({ mode: 'settle', bucket: null, project: true, live: true }) };
    const wrote = {};
    for (const [path, door] of Object.entries(doors)) {
      for (const c of CASES) {
        if (c.once && path !== 'closed') continue;
        await db.query('rollback'); await db.query('begin');
        const tag = `${path}, ${c.tag}`;
        let shown = null;
        const h = await hunter(db, M, { ...c.hero, ...(c.stop ? { running: { kind: 'artisan', id: 'fuel_pithwood', left: c.stop.count } } : {}),
          beforeEnter: async () => {
            if (c.pick) { const r = await pick(UID, c.pick[0], c.pick[1]); if (!r || r.ok !== true) throw new Error(`${tag}: the pick answered ${JSON.stringify(r)}`); }
            if (!c.stop) return;
            if (c.stop.ago) await db.query(`update public.player_state set active_since = now() - make_interval(mins => $2), accrued_to = now() - make_interval(mins => $2) where user_id = $1 and slot = 0`, [UID, c.stop.ago]);
            /* what the hunt's page shows for "back to the job" while the bench still runs */
            shown = (await one(db, 'select public.hr_state_of($1::uuid, 0)', [UID]))?.hunt_after?.job ?? null;
            /* THE CLIENT'S STOP BEFORE ENTER (src/session/party-intents.js settleTownActivity): the edge's own set_activity */
            await db.query('delete from public.hr_rate_counters');
            const stop = await M.SA.runSetActivity({ exec, user: UID, slot: 0, intentId: idem(), activity: { kind: 'idle' } });
            if (!stop || stop.status !== 200) throw new Error(`${tag}: the stop before Enter answered ${stop && stop.status} ${JSON.stringify(stop && stop.body).slice(0, 200)}`);
          } });
        if (c.stop && !c.stop.ago && (!shown || shown.kind !== 'artisan' || shown.id !== 'fuel_pithwood' || shown.left !== c.stop.count)) {
          problems.push(`${tag}: the page's job before Enter was ${JSON.stringify(shown)}, not fuel_pithwood with ${c.stop.count} left`);
        }
        const frozen = await one(db, `select jsonb_build_object('choice', after_choice, 'skill', after_skill) from public.hunt_sessions where id = $1`, [h.sid]);
        if (!frozen || frozen.choice !== c.want.choice || (frozen.skill ?? null) !== (c.want.skill ?? null)) problems.push(`${tag}: the hunt froze ${JSON.stringify(frozen)}`);
        /* a pick made after Enter is the NEXT hunt's: this one keeps its own */
        const later = await pick(UID, c.want.choice === 'wait' ? 'job' : 'wait', null);
        if (!later || later.ok !== true) problems.push(`${tag}: a pick during the hunt answered ${JSON.stringify(later)}`);
        if (c.loot) {
          await db.query(`insert into public.player_inventory as pi (user_id, slot, item_id, qty) values ($1, 0, $2, $3)
                          on conflict (user_id, slot, item_id) do update set qty = pi.qty + excluded.qty`, [UID, IN, c.loot * NEED]);
        }
        for (const t of ticksOf(90000, SPAN_MS)(h.from)) {
          const r = await M.HS.settleHunt({ exec, user: UID, slot: 0, grounds: groundsOf(M), atMs: t, ...door(h.sid) });
          if (!r || r.outcome !== 'paid' || await one(db, 'select ended_at is not null from public.hunt_sessions where id = $1', [h.sid])) break;
        }
        const s0 = await snapshot(db, h.sid);
        if (s0.session.end_reason !== 'died') { problems.push(`${tag}: CONTROL: the doomed hero's hunt ended ${s0.session.end_reason}`); continue; }
        let gold0 = Number(s0.gold);
        /* the player came back before the minute's sweep and put the hero on a job: that is their choice now */
        if (c.moved === 'trade') {
          if (!(await tradeJob())) { problems.push(`${tag}: CONTROL: no trade job would start`); continue; }
          gold0 = Number((await snapshot(db, h.sid)).gold);   // the job's own fee is the job's, not the plan's
        } else if (c.moved) await db.query(`update public.player_state set active_kind = 'artisan', active_id = 'fuel_pithwood', active_since = now(), accrued_to = now() where user_id = $1 and slot = 0`, [UID]);
        const ran = await sweep();
        const s = await snapshot(db, h.sid);
        const done = await one(db, 'select after_done from public.hunt_sessions where id = $1', [h.sid]);
        const left = await one(db, 'select active_left from public.player_state where user_id = $1 and slot = 0', [UID]);
        const rows = await one(db, `select jsonb_agg(jsonb_build_object('kind', l.kind, 'intent', regexp_replace(l.intent, ':[0-9]+$', ''), 'gold', l.gold,
                                              'meta', l.meta - 'at' - 'session' - 'hunt_session') order by l.id)
                                      from public.player_ledger l where l.user_id = $1
                                       and (l.intent in ('resume', 'after_hunt') or l.intent like 'training_start:%')`, [UID]);
        wrote[c.tag] = { ...wrote[c.tag], [path]: JSON.stringify([s.active, left ?? null, done && { ...done, at: null, session: null }, rows]) };
        if (!done || done.state !== c.want.state || (done.why ?? null) !== (c.want.why ?? null)) problems.push(`${tag}: the hunt's choice came to ${JSON.stringify(done)}, wanted ${c.want.state}${c.want.why ? ' / ' + c.want.why : ''}`);
        if (s.active !== c.want.active) problems.push(`${tag}: the hero is ${s.active}, not ${c.want.active}`);
        if (ran !== (c.want.choice === 'train' ? 1 : 0)) problems.push(`${tag}: the sweep ran ${ran} hunt(s)`);
        if (c.want.left != null && left !== c.want.left) problems.push(`${tag}: the bench came back with ${left} left, not the ${c.want.left} it had at the Stop`);
        if (c.want.state === 'started') {
          const f = await fee('melee');
          if (!(f > 0) || done.fee !== f || Number(s.gold) !== gold0 - f) problems.push(`${tag}: the start charged ${done.fee} (purse ${gold0} -> ${s.gold}), not the server's ${f}`);
          const fees = (rows || []).filter((r) => r.intent === 'training_start:training_yard_melee');
          const outs = (rows || []).filter((r) => r.intent === 'after_hunt');
          if (fees.length !== 1 || Number(fees[0].gold) !== -f || outs.length !== 1) problems.push(`${tag}: the fee and the plan's outcome are not journalled once each: ${JSON.stringify(rows)}`);
          /* once: a second sweep, and the start asked again, charge nothing and open nothing */
          const again = await sweep();
          const twice = await one(db, 'select public.hr_hunt_after_start($1::uuid)', [h.sid]);
          const g2 = Number(await one(db, 'select coalesce((select w.gold from public.account_wallet w where w.user_id = $1), 0)::text', [UID]));
          if (again !== 0 || twice !== null || g2 !== gold0 - f) problems.push(`${tag}: a second sweep ran ${again}, a second start answered ${JSON.stringify(twice)}, the purse is ${g2}`);
          /* the training session never trains again unasked: its own frozen choice is not a training one */
          const t = await one(db, `select jsonb_build_object('choice', h.after_choice, 'hours', h.hours_limit) from public.hunt_sessions h where h.user_id = $1 and h.slot = 0 and h.ended_at is null`, [UID]);
          if (!t || t.choice === 'train' || t.hours !== 1) problems.push(`${tag}: the training session opened as ${JSON.stringify(t)}`);
        } else if (Number(s.gold) !== gold0) {
          problems.push(`${tag}: gold moved (${gold0} -> ${s.gold}) with nothing started`);
        }
        if (c.want.why === 'insufficient_gold' && (!(done.fee > 0) || done.purse !== 0)) problems.push(`${tag}: the refusal does not say the fee and the purse: ${JSON.stringify(done)}`);
        if (c.want.why === 'low_level' && !(done.need > 0)) problems.push(`${tag}: the refusal does not say the Level the yard needs: ${JSON.stringify(done)}`);
        if (c.want.left != null) {
          /* THE ENGINE SPENDS EXACTLY THE COUNT: stopping the resumed bench settles its run first */
          const before = await stock();
          await db.query('delete from public.hr_rate_counters');
          const stop = await M.SA.runSetActivity({ exec, user: UID, slot: 0, intentId: idem(), activity: { kind: 'idle' } });
          const used = before - await stock();
          if (!stop || stop.status !== 200) problems.push(`${tag}: stopping the resumed bench answered ${stop && stop.status}`);
          else if (used !== c.want.left * NEED) problems.push(`${tag}: the resumed bench spent ${used} ${IN} of the ${before} held, not the ${c.want.left * NEED} it had left`);
        }
      }
    }
    for (const c of CASES) {
      const w = wrote[c.tag] || {};
      if (!c.once && w.closed !== w.viewed) problems.push(`${c.tag}: the two doors wrote different rows: closed ${w.closed} / viewed ${w.viewed}`);
    }
    /* A HUNT THE PLAYER LEAVES WAITS IN TOWN, whatever was picked: nothing is resumed, nothing is pending, no gold moves. */
    await db.query('rollback'); await db.query('begin');
    {
      const h = await hunter(db, M, { ...hearth(STRONG),
        beforeEnter: async () => { const r = await pick(UID, 'train', 'melee'); if (!r || r.ok !== true) throw new Error('the pick answered ' + JSON.stringify(r)); } });
      await run(db, M, h.from, () => [h.from + 60000]);
      const g0 = Number((await snapshot(db, h.sid)).gold);
      /* the player leaves a minute in, on the hunt's own clock (the fixture's hunt began 25 minutes ago) */
      await db.query(`select set_config('hr.test_now', $1, true)`, [new Date(h.from + 61000).toISOString()]);
      await asUser(db, UID);
      const lv = await one(db, 'select public.hr_hunt_leave(0, $1::uuid)', [idem()]);
      await db.query(`select set_config('request.jwt.claim.sub', '', true), set_config('hr.test_now', '', true)`);
      await run(db, M, h.from, () => [h.from + SPAN_MS]);
      const ran = await sweep();
      const s = await snapshot(db, h.sid);
      const done = await one(db, 'select after_done from public.hunt_sessions where id = $1', [h.sid]);
      if (!lv || lv.ok !== true || s.session.end_reason !== 'left') problems.push(`left: CONTROL: the leave answered ${JSON.stringify(lv)} and the hunt ended ${s.session.end_reason}`);
      else if (s.active !== 'idle:' || done !== null || ran !== 0) problems.push(`left: a hunt the player left ran its choice: ${s.active}, ${JSON.stringify(done)}, sweep ${ran}`);
      if (await one(db, `select count(*)::int from public.player_ledger where user_id = $1 and (intent = 'after_hunt' or intent like 'training_start:%')`, [UID])) problems.push('left: a training row was journalled for a hunt the player left');
      void g0;
    }
    /* A FORGED CHOICE, SKILL OR PRICE: the verb names catalogue rows and nothing else, and no client role reaches the start. */
    await db.query('rollback'); await db.query('begin');
    {
      await hunter(db, M, { ...STRONG });
      for (const [choice, skill, want] of [['nap', null, 'bad_choice'], ['train', null, 'bad_skill'], ['train', 'cooking', 'bad_skill'], ['train', 'melee; drop', 'bad_skill'],
        ['wait', 'melee', 'bad_skill'], ['job', 'melee', 'bad_skill'], [null, null, 'bad_choice']]) {
        const r = await pick(UID, choice, skill);
        if (!r || r.error !== want) problems.push(`forged: ${choice} / ${skill} answered ${JSON.stringify(r)}, wanted ${want}`);
      }
      const stored = await one(db, `select jsonb_build_object('c', after_choice, 's', after_skill) from public.player_state where user_id = $1 and slot = 0`, [UID]);
      if (stored.c !== null || stored.s !== null) problems.push(`forged: a refused pick was stored: ${JSON.stringify(stored)}`);
      const args = await one(db, `select pg_get_function_identity_arguments('public.hr_hunt_after_set(integer,text,text,uuid)'::regprocedure)`);
      if (args !== 'p_slot integer, p_choice text, p_skill text, p_idem uuid') problems.push(`forged: the verb takes ${args}: a price or a count has no place in it`);
      for (const sig of ['public.hr_hunt_after_start(uuid)', 'public.hr_hunt_after_sweep(integer)', 'public.hr_hunt_resume(uuid,integer,uuid,text,bigint)', 'public.hr_hunt_after_job(uuid,integer)']) {
        for (const role of ['anon', 'authenticated', 'hr_engine']) {
          if (await one(db, 'select has_function_privilege($1, $2, $3)', [role, sig, 'execute'])) problems.push(`forged: ${role} can run ${sig}`);
        }
      }
    }
    return problems;
  }),
  /* EACH PARTY SEAT'S OWN CHOICE FOR ITS OWN HERO: two seats on one hunt, one picked "wait in town", the other never picked
     and has a town job (the hearth's fuel run). The frail seat dies; the other goes home with it (the leader's line All come home,
     1093-party-rule.sql). Each hunt froze its own hero's choice, and each end ran its own. */
  'ITINERARY-PARTY': async (db, M) => inTx(db, async () => {
    const problems = [];
    const FRAIL = { minutesAgo: 25, inv: {}, bag: [], gold: 0, hp: 5, options: { on_empty: 'end' } };
    const h = await hunter(db, M, { deadly: true, party: [hearth({ ...FRAIL, keepKit: true }),
      hearth({ ...STRONG, level: 60, keepKit: true })], beforeEnter: async () => {
      for (const u of UIDS.slice(0, 2)) await admin(db, u, { equip: { weapon: 'practice_club', shield: null } });
      await db.query('update public.player_state set party_leave_together = true where user_id = $1 and slot = 0', [UIDS[0]]);
      await asUser(db, UIDS[1]);
      const r = await one(db, 'select public.hr_hunt_after_set(0, $1, null, $2::uuid)', ['wait', idem()]);
      await db.query(`select set_config('request.jwt.claim.sub', '', true)`);
      if (!r || r.ok !== true) throw new Error('seat 1\'s pick answered ' + JSON.stringify(r));
    } });
    /* seat 1's own automatic end (a death sends only its own hero home since lane/bag-full-party, ENDS_ALONE): its stamina runs out at
       +6 min, after seat 0 has died */
    await db.query(`update public.player_state set stamina_ms = 360000, stamina_at = (select hunt_from from public.hunt_sessions where id = $2)
                     where user_id = $1 and slot = 0`, [UIDS[1], h.sids[1]]);
    await run(db, M, h.from, ticksOf(90000, 10 * 60000), { user: UIDS[1] });
    const [a, b] = await Promise.all(h.sids.map((sid, i) => snapshot(db, sid, UIDS[i])));
    const plans = await one(db, `select jsonb_agg(jsonb_build_object('choice', after_choice, 'done', after_done->>'state', 'why', after_done->>'why') order by entered_at, id)
                                   from public.hunt_sessions where id = any($1::uuid[])`, [h.sids]);
    if (a.session.end_reason !== 'died' || b.session.end_reason !== 'stamina') return [`CONTROL: the seats ended ${a.session.end_reason} / ${b.session.end_reason}`];
    const by = Object.fromEntries(await Promise.all(h.sids.map(async (sid) => [sid, await one(db, `select jsonb_build_object('choice', after_choice, 'state', after_done->>'state', 'why', after_done->>'why') from public.hunt_sessions where id = $1`, [sid])])));
    const p0 = by[h.sids[0]]; const p1 = by[h.sids[1]];
    if (p0.choice !== 'job' || p0.state !== 'resumed' || a.active !== HEARTH) problems.push(`the seat that never picked: ${JSON.stringify(p0)}, hero ${a.active}`);
    if (p1.choice !== 'wait' || p1.state !== 'waited' || p1.why !== 'chose_wait' || b.active !== 'idle:') problems.push(`the seat that picked wait: ${JSON.stringify(p1)}, hero ${b.active}`);
    void plans;
    return problems;
  }),
  /* A SECOND APPLY OF THE TWO ITINERARY FILES IS BYTE-IDENTICAL (bodies, grants, columns, the trigger, the section and baseline
     rows, the cron job, the catalogue's rows): §0 accepts its own post-images. Judged AS OF the file (PARTY-LEAVE-IDEM's move). */
  'ITINERARY-IDEM': async (main) => {
    const FILES = ['2027-04-25-hunt-after-catalogue.generated.sql', '2027-04-25-hunt-itinerary.sql'];
    const SIGS = [HR, LN, AS, AV, AJ, AF, AT, AW];
    const order = loadApplyOrder(ROOT).order;
    const later = order.slice(order.indexOf(FILES[1]) + 1).map((f) => readFileSync(join(ROOT, 'supabase', 'migrations', f), 'utf8'));
    const authoredLater = (sig) => {
      const fn = sig.slice('public.'.length, sig.indexOf('('));
      const re = new RegExp('create\\s+or\\s+replace\\s+function\\s+(?:public\\.)?' + fn + '\\s*\\(|pg_get_functiondef\\(\\s*\'(?:public\\.)?' + fn + '\\(', 'i');
      /* (a file that patches a list of literal signatures in one loop, as 1575 does, reads each body through its row) */
      return later.some((t) => re.test(t) || (/pg_get_functiondef\(r\.fn::regprocedure\)/.test(t) && t.includes("'" + sig + "'")));
    };
    const { bootReplay } = await import('./schema-replay.mjs');
    const { db } = await bootReplay({ upTo: FILES[1] });
    try {
      return await inTx(db, async () => {
        for (const sig of SIGS) {
          if (authoredLater(sig)) continue;
          await db.exec(String(await one(main, 'select pg_get_functiondef($1::regprocedure)', [sig])));
        }
        if (AS_OF_PLANT) {
          const d = String(await one(db, 'select pg_get_functiondef($1::regprocedure)', [AS_OF_PLANT.fn])).split(String.fromCharCode(13)).join('');
          if (d.split(AS_OF_PLANT.find).length !== 2) { AS_OF_PLANT.missed = true; return ['HARNESS: the plant\'s anchor is not in the body as of the file']; }
          await db.exec(d.replace(AS_OF_PLANT.find, () => AS_OF_PLANT.replace));
        }
        const shape = async () => JSON.stringify({
          bodies: await Promise.all(SIGS.map((s) => one(db, `select md5(replace(prosrc, chr(13), '')) || ':' || coalesce(array_to_string(proacl, ','), '') from pg_proc where oid = $1::regprocedure`, [s]))),
          columns: await q(db, `select table_name, column_name, data_type, is_nullable from information_schema.columns where table_schema = 'public'
                                 and ((table_name = 'player_state' and column_name in ('after_choice', 'after_skill', 'last_activity_stopped_at'))
                                   or (table_name = 'hunt_sessions' and column_name like 'after\\_%')) order by 1, 2`),
          checks: await q(db, `select conname, pg_get_constraintdef(oid) as def from pg_constraint where conname in ('player_state_after_choice_fk', 'player_state_after_skill_ck', 'hunt_sessions_after_ck') order by 1`),
          trigger: await q(db, `select pg_get_triggerdef(oid) as def, tgenabled from pg_trigger where tgname in ('hr_hunt_after_freeze', 'hr_last_activity_note') order by 1`),
          rows: await q(db, `select 'section' as k, to_jsonb(s) - 'updated_at' as v from public.hr_state_sections s where key = 'hunt_after'
                             union all select 'baseline', to_jsonb(b) from public.hr_client_rpc_baseline b where proname = 'hr_hunt_after_set'
                             union all select 'choice', to_jsonb(c) from public.hr_hunt_after_choices c
                             union all select 'rule', to_jsonb(r) from public.hr_hunt_after_rule r order by 1, 2`),
          cron: await q(db, `select jobname, schedule, command from cron.job where jobname = 'hr-hunt-after'`).catch(() => 'no cron here'),
        });
        const before = await shape();
        if (!before.includes('hr_hunt_after_freeze') || !before.includes('"k":"section"') || !before.includes('"k":"baseline"')) return [`CONTROL: the replayed chain carries no itinerary: ${before.slice(0, 300)}`];
        for (const f of FILES) {
          const sql = readFileSync(join(ROOT, 'supabase', 'migrations', f), 'utf8').replace(/\r\n/g, '\n');
          try { await db.exec(sql); } catch (e) { return [`the second apply of ${f} RAISED: ${String(e.message).split('\n')[0]}`]; }
        }
        const after = await shape();
        return after === before ? [] : [`the second apply moved ${firstDiff(before, after)}`];
      });
    } finally { await db.close?.(); }
  },
  DEATHXP: async (db, M) => inTx(db, async () => {
    const problems = [];
    const { sid, from } = await hunter(db, M, DOOMED);
    const x0 = await one(db, `select jsonb_object_agg(skill_id, xp) from public.player_skills where user_id = $1 and slot = 0`, [UID]);
    const l0 = Number(await one(db, 'select level_xp from public.player_state where user_id = $1 and slot = 0', [UID]));
    await run(db, M, from, ticksOf(90000, SPAN_MS));
    const s = await snapshot(db, sid);
    const deaths = (s.events || []).filter((e) => e[0] === 'death');
    if (deaths.length !== 1) return [`CONTROL: the weak hero died ${deaths.length} time(s)`];
    if (!deaths[0][2] || deaths[0][2].xp_lost === undefined) problems.push(`the death event states no price: ${JSON.stringify(deaths[0])}`);
    const price = s.death_xp || {};
    if (!(Number(price.level) > 0)) problems.push(`the death cost no Level XP: ${JSON.stringify(price)}`);
    if (Number(s.level_xp) !== l0 + Number(s.tally.xp.level || 0) - Number(price.level || 0)) {
      problems.push(`Level XP ${s.level_xp} != start ${l0} + gains ${s.tally.xp.level || 0} - price ${price.level}`);
    }
    for (const [k, v] of Object.entries(price)) {
      if (k === 'level') continue;
      const gained = s.tally.xp[k] || 0;
      const now = s.skills[k][0];
      if (now !== Math.floor(x0[k] + gained) - v && Math.abs(now - (x0[k] + gained - v)) > 1) problems.push(`${k}: bank ${now} != start ${x0[k]} + gains ${gained} - price ${v}`);
    }
    /* AN OVER-CHARGE: the death's window re-proposed with one Level XP more than its permille share. */
    await db.query('rollback'); await db.query('begin');
    const o = await hunter(db, M, DOOMED);
    let refused = null;
    for (const t of ticksOf(90000, SPAN_MS)(o.from)) {
      let hit = false;
      const x = await settleTo(db, M, t, { tamper: (c) => {
        const dx = c.members[0].hunt.death_xp;
        if (dx.length) { hit = true; dx[0] = { ...dx[0], level: (dx[0].level || 0) + 1 }; }
      } });
      if (hit) { refused = x.res; break; }
      if (!x.res || x.res.ok !== true) break;
    }
    if (!refused) problems.push('CONTROL: no window with a death to over-charge');
    else if (refused.error !== 'death_xp_over') problems.push(`a death charged over its share answered ${JSON.stringify(refused).slice(0, 200)}`);
    return problems;
  }),
  TALLY: async (db, M) => inTx(db, async () => {
    const problems = [];
    /* it enters hurt, so it eats: a hero in town stands at its whole Health, its Talents' share in it (2260-town-health-talents.sql) */
    const { sid, from } = await hunter(db, M, { ...STRONG, hp: 100 });
    await run(db, M, from, ticksOf(90000, SPAN_MS));
    const t = await one(db, `select to_jsonb(t) from public.hunt_session_tally t where session_id = $1`, [sid]);
    const l = await one(db, `select jsonb_build_object(
        'coins', coalesce(sum(case when kind <> 'hunt' then gold else 0 end), 0),
        'kills', coalesce(sum(case when jsonb_typeof(meta->'kills') = 'number' then (meta->>'kills')::int else 0 end), 0))
      from public.player_ledger where session_id = $1`, [sid]);
    if (Number(t.coins) !== Number(l.coins) || Number(t.kills) !== Number(l.kills)) problems.push(`tally ${t.coins}/${t.kills} != ledger ${l.coins}/${l.kills}`);
    const own = await one(db, `select coalesce(sum(-qty), 0)::int from public.player_ledger where session_id = $1 and intent = 'supply_own'`, [sid]);
    const sup = Object.values(t.supplies || {}).reduce((a, n) => a + Number(n), 0);
    if (Number(own) !== sup) problems.push(`tally supplies ${sup} != supply_own rows ${own}`);
    if (!(Number(t.kills) > 0)) problems.push('CONTROL: nothing was killed');
    if (!(sup > 0)) problems.push('CONTROL: the hero ate nothing');
    return problems;
  }),
  ANALYZER: async (db, M) => inTx(db, async () => {
    const problems = [];
    const { sid, from } = await hunter(db, M, STRONG);
    await run(db, M, from, ticksOf(90000, SPAN_MS));
    const t = await one(db, `select jsonb_build_object('dealt', dealt, 'taken', taken) from public.hunt_session_tally where session_id = $1`, [sid]);
    if (!(Number(t.dealt.total) > 0) || !t.dealt.byAbility || !(Number(t.dealt.byAbility.basic) > 0)) problems.push(`the session recorded no damage dealt: ${JSON.stringify(t)}`);
    await asUser(db, UID);
    const free = await one(db, 'select public.hr_hunt_analyzer(0, null)');
    await db.query(`select public.hr_premium_grant($1, 0, now() + interval '1 day', 'probe')`, [UID]);
    await asUser(db, UID);
    const prem = await one(db, 'select public.hr_hunt_analyzer(0, null)');
    /* Basic for everyone, the rest for premium (2026-10-26-hunt-analyzer-basic.sql, Tyler 10-19): a free read is the
       basic block (kills, XP, gold), never the damage tally. */
    if (!free || free.ok !== true || free.tier !== 'basic' || !free.hero || free.hero.dealt !== undefined || !(Number(free.hero.kills) > 0)) {
      problems.push(`a free character's analyzer read answered ${JSON.stringify(free).slice(0, 160)}`);
    }
    if (!prem || prem.ok !== true || Number(prem.hero.dealt.total) !== Number(t.dealt.total) || Number(prem.hero.kills) <= 0) {
      problems.push(`the premium analyzer read ${JSON.stringify(prem && prem.hero).slice(0, 200)} is not the session's tally`);
    }
    return problems;
  }),
  /* REPORT (lane/c-hunt-report FB-7, GR-66; 1053-hunt-report.sql): THE SAME BLOCK FOR A HUNT VIEWED AND CLOSED. A hero that dies
     (DOOMED) and one that eats its way through (STRONG, its bar's food rule) each hunt twice, the tick's 90 s windows (browser closed)
     and a player's irregular instants (viewed): both write the same report, byte for byte. The dying hero's lowest health is 0, struck
     by the monster its death row names, at the death's own instant, and it counts a close call; the eating hero's food rule fired as
     often as it ate, and the report holds the bar as played and the gear worn. The `hunt` section (every character) carries the stored
     report with the rules block's shares, and the free analyzer's session block carries it too. The dying hero enters at 60 of its
     190 HP, over the quarter line: DOOMED's 20 is under it, and a close call is a blow across it (report.js), so DOOMED's death counted
     one only when the walk to its first pull regenerated it over the line (since lane/engine-movement it pulls the corridor's ghoul,
     on its way, at once). */
  REPORT: async (db, M) => {
    const problems = [];
    const DYING = { ...DOOMED, hp: 60 };
    for (const [who, fx] of [['the dying hero', DYING], ['the eating hero', { ...STRONG, hp: 100 }]]) {
      const { a, b } = await compareRuns(db, M, fx, ticksOf(90000, SPAN_MS), attendedCuts);
      const ra = a[0].tally && a[0].tally.report, rb = b[0].tally && b[0].tally.report;
      if (!ra || !Object.keys(ra).length) { problems.push(`${who}: CONTROL: no report was written (${JSON.stringify(a[0].tally).slice(0, 200)})`); continue; }
      if (canon(ra) !== canon(rb)) problems.push(`${who}: the browser closed wrote ${canon(ra).slice(0, 300)}, the hunt viewed ${canon(rb).slice(0, 300)} ${firstDiff(canon(ra), canon(rb))}`);
      if (!Array.isArray(ra.bar) || !ra.gear || !Number.isInteger(ra.gear.n)) problems.push(`${who}: the report holds no bar or gear: ${canon(ra).slice(0, 300)}`);
      if (fx === DYING) {
        const death = (a[0].events || []).find((e) => e[0] === 'death');
        if (!death) { problems.push(`${who}: CONTROL: it did not die`); continue; }
        if (!ra.low || ra.low.pm !== 0 || ra.low.at !== Date.parse(death[1])) problems.push(`${who}: its lowest health ${JSON.stringify(ra.low)} is not 0 at its death ${death[1]}`);
        if (ra.low && ra.low.by !== (death[2] && death[2].monster)) problems.push(`${who}: its lowest health names ${ra.low && ra.low.by}, the death row ${JSON.stringify(death[2])}`);
        if (!(ra.close >= 1)) problems.push(`${who}: a death counted no close call (${ra.close})`);
      } else {
        /* every meal is one use of the bar rule that names that food (the ledger's own and store counts, against the report's uses) */
        const eaten = {};
        for (const src of [a[0].tally.supplies, a[0].tally.bought]) for (const [k, n] of Object.entries(src || {})) eaten[k] = (eaten[k] || 0) + Number(n);
        const ate = Object.values(eaten).reduce((n, x) => n + x, 0);
        const fired = ra.bar.filter(([, uses]) => uses in eaten).reduce((n, [rule]) => n + Number((ra.fired || {})[rule] || 0), 0);
        if (!(ate > 0)) problems.push(`${who}: CONTROL: it ate nothing`);
        else if (fired !== ate) problems.push(`${who}: its food rules fired ${fired} times, it ate ${ate} (${JSON.stringify(eaten)}, ${JSON.stringify(ra.fired)})`);
        if (!(ra.low && ra.low.pm > 0 && ra.low.pm < 1000)) problems.push(`${who}: CONTROL: its lowest health ${JSON.stringify(ra.low)} is no reading`);
      }
    }
    /* the readers, in one transaction (the hunt section, the free analyzer block) */
    await inTx(db, async () => {
      const h = await hunter(db, M, DOOMED);
      await run(db, M, h.from, ticksOf(90000, SPAN_MS));
      const stored = await one(db, 'select report from public.hunt_session_tally where session_id = $1', [h.sid]);
      const view = await one(db, `select public.hr_hunt_view($1::uuid)->'tally'->'report'`, [h.sid]);
      const dealt = await one(db, `select dealt->'byAbility' from public.hunt_session_tally where session_id = $1`, [h.sid]);
      if (!view || canon(view.low) !== canon(stored.low) || canon(view.bar) !== canon(stored.bar) || canon(view.dealt) !== canon(dealt)) {
        problems.push(`the hunt section's report ${JSON.stringify(view).slice(0, 300)} is not the stored one with its shares`);
      }
      const basic = await one(db, 'select public.hr_hunt_analyzer_basic(public.hr_hunt_analyzer_of($1::uuid, 0, $2::uuid))', [UID, h.sid]);
      if (!basic || !basic.session || canon(basic.session.report) !== canon(view)) problems.push(`the free analyzer's session carries ${JSON.stringify(basic && basic.session).slice(0, 200)}`);
    });
    return problems;
  },
  /* ANALYZER-COVER (lane/a-analyzer-coins 2026-11-18, 2027-05-15-analyzer-cover-coins.sql), BOTH PATHS: the analyzer's coins
     are every coin the hunt put in the purse. A thin-purse hero eats store food and sells its looted bones to pay for it (bones
     made coverable at a meal's price, as PARTY-GRIEF does). After the cover sales the analyzer's coins less its waste are the
     purse's own move (the end card's and away card's Gold, summary-model.js goldKeptOf / away-recap.js goldOf), and its loot
     value prices only the bones still held. Before the fix the coins left the cover gold out and the cards' Gold under-read the
     purse by it. The tick (browser closed) and the player's own settle (hunt viewed) land the same figures. */
  'ANALYZER-COVER': async (db, M) => inTx(db, async () => {
    const problems = [];
    const HSEC = await import(pathToFileURL(join(ROOT, 'src', 'session', 'hunt-sections.js')).href);
    const SM = await import(pathToFileURL(join(ROOT, 'src', 'hunt-view', 'summary-model.js')).href);
    /* a thin purse at the store's 3 g meal (lane/b-econ2). 17 g since lane/engine-movement: the hero meets the corridor's rat, on its
       way, first, and from 20 g its purse fell no lower than 8 g in 20 minutes, so no window sold a Bone; from 17 g the window to
       +720 s sells one, and from 14 g the first window ran out before a Bone dropped (gold_out) */
    const START = 17;
    const h = await hunter(db, M, { minutesAgo: 25, inv: {}, bag: [], gold: START, level: 3,
      options: { stance: 'balanced', supply_source: 'store', on_empty: 'end', gold_floor: 0,
        slots: [{ action: { type: 'consume', id: 'salted_shrimp' }, conditions: [{ metric: 'self_hp_pct', op: 'lt', value: 99 }], join: 'and' }] } });
    const meal = M.SB.BASIC_SUPPLIES.find((x) => x.id === 'salted_shrimp').price;
    await db.query('insert into public.hr_hunt_cover_items (item_id, unit) values ($1, $2) on conflict (item_id) do update set unit = $2', ['bones', meal]);
    /* (lane/sig-flame) the company stokes Off, as PARTY-GRIEF's do: on the lit flame (1160-arm-inner-flame.sql) Keep full burned this
       purse's 2 Bones in the windows before it ran short (main's store meal, 10 bought for 40 g), so no window had one to sell and the
       hunt ended gold_out. The cover never sells a Remains in the game (coverSellable: junk only; the Bones are this arm's own row above),
       and the fire's share of a thin purse is the designer's (CONFLICTS 2026-12-06); 1159-flame-spares-cover.sql's §4 holds the spare. */
    await db.query(`insert into public.company_flame (user_id, stoke) values ($1, public.hr_flame_stoke_clamp('{"keep": "off"}'::jsonb))
                    on conflict (user_id) do update set stoke = excluded.stoke`, [UID]);
    const exec = makeExec(db);
    const doors = { closed: { mode: 'tick', session: h.sid }, viewed: { mode: 'settle', project: true, live: true, minWindowMs: 0 } };
    const seen = {};
    await db.query('savepoint analyzer_cover');
    for (const [path, door] of Object.entries(doors)) {
      for (const t of ticksOf(90000, SPAN_MS)(h.from)) {
        const r = await M.HS.settleHunt({ exec, user: UID, slot: 0, grounds: groundsOf(M), atMs: t, ...door });
        if (!r || (r.outcome !== 'paid' && r.outcome !== 'none')) { problems.push(`${path}: the window to +${t - h.from} ms answered ${r && r.outcome}/${r && r.reason}`); break; }
        if (r.outcome === 'none' || r.ended) break;
      }
      const s = await snapshot(db, h.sid);
      const answer = await one(db, 'select public.hr_hunt_analyzer_of($1::uuid, 0, $2::uuid)', [UID, h.sid]);
      const a = answer.hero;
      const cover = Number(s.tally.cover_gold);
      const sold = Number((s.ledger.vendor_cover || [0])[0]);
      if (!(cover > 0)) { problems.push(`${path}: CONTROL: no window sold bones to pay the store (ended ${s.session.end_reason}, kills ${s.tally.kills}, coins ${s.tally.coins}, store ${s.tally.supply_gold}, loot ${JSON.stringify(s.tally.loot)})`); break; }
      if (sold !== cover) problems.push(`${path}: CONTROL: the vendor_cover rows paid ${sold}, the tally says ${cover}`);
      const purse = s.gold - START;
      if (Number(a.coins) - Number(a.waste) !== purse) {
        problems.push(`${path}: the analyzer's coins ${a.coins} less its waste ${a.waste} read ${Number(a.coins) - Number(a.waste)}, the purse moved ${purse} (the cover sales paid ${cover})`);
      }
      const units = Object.fromEntries((await q(db, 'select item_id, unit from public.hr_hunt_vendor_value')).map((r) => [r.item_id, Number(r.unit)]));
      const held = Object.entries(s.tally.loot || {}).reduce((n, [k, c]) => n + Math.max(0, Math.floor(Number(c)) - Math.floor(Number((s.tally.covered || {})[k] || 0))) * (units[k] || 0), 0);
      if (Number(a.loot_value) !== held) problems.push(`${path}: the analyzer's loot value ${a.loot_value} is not the ${held} gold of loot still held (covered ${JSON.stringify(s.tally.covered)})`);
      if (Number(a.balance) !== Number(a.coins) + Number(a.loot_value) - Number(a.waste)) problems.push(`${path}: the balance ${a.balance} is not coins + loot value - waste`);
      /* ...and the END CARD's Gold, read the client's own way from this answer (hunt-sections.js analyzerFrom, summary-model.js goldKeptOf). */
      const kept = SM.goldKeptOf((HSEC.analyzerFrom({ read: () => null }, answer) || {}).hero);
      if (!kept || kept.net !== purse) problems.push(`${path}: the end card's Gold reads ${kept && kept.net}, the purse moved ${purse}`);
      seen[path] = { coins: a.coins, waste: a.waste, loot_value: a.loot_value, purse, ended: s.session.ended_at, reason: s.session.end_reason };
      await db.query('rollback to savepoint analyzer_cover');
    }
    if (seen.closed && seen.viewed && canon(seen.closed) !== canon(seen.viewed)) problems.push(`browser closed ${canon(seen.closed)} vs viewed ${canon(seen.viewed)}`);
    return problems;
  }),
  BETA: async (db, M) => inTx(db, async () => {
    const problems = [];
    const cap = M.HSD.STAMINA_MAX_MS;
    const HSEC = await import(pathToFileURL(join(ROOT, 'src', 'session', 'hunt-sections.js')).href);
    const [HUNTER, TOWN] = UIDS;
    const flag = (on) => db.query("update public.hr_flags set enabled = $1 where key = 'beta_premium'", [on]);
    if (!(await one(db, "select count(*)::int from public.hr_flags where key = 'beta_premium'"))) return ['no hr_flags beta_premium row'];
    /* TWO FREE heroes: one hunting (the edge's read, the analyzer), one in town whose pool emptied 13 h ago. */
    const { from } = await hunter(db, M, STRONG);
    await run(db, M, from, ticksOf(90000, 90000));
    await character(db, M, TOWN, {});
    await db.query(`update public.player_state set stamina_ms = 0, stamina_at = now() - interval '13 hours' where user_id = $1 and slot = 0`, [TOWN]);
    const prem = await q(db, 'select outfit_id from public.hr_outfits where premium order by sort');
    if (!prem.length) return ['no premium outfit to probe with'];
    const po = prem[0].outfit_id;
    /* Every surface, as the server answers it. */
    const surfaces = async () => {
      const env = await one(db, 'select public.hr_state_of($1::uuid, 0)', [HUNTER]);
      const town = await one(db, 'select public.hr_state_of($1::uuid, 0)', [TOWN]);
      await asUser(db, HUNTER);
      const rpc = await one(db, 'select public.hr_hunt_analyzer(0, null)');
      await asUser(db, TOWN);
      const claim = await one(db, 'select public.hr_login_claim(0, $1::uuid)', [idem()]);
      const outfit = await one(db, 'select public.hr_outfit_set(0, $1, $2::jsonb, $3::uuid)', [po, '{}', idem()]);
      await db.query(`select set_config('request.jwt.claim.sub', '', true)`);
      return {
        section: env.premium && env.premium.active === true,
        perks: !!env.premium && ['analyzer', 'outfits', 'login'].every((k) => env.premium.perks && env.premium.perks[k] === true),
        client: HSEC.isPremium({ read: (k) => env[k] }) === true,
        edgeCap: Number(await one(db, `select public.hr_hunt_instance_read($1::uuid, 0)->'members'->0->'session'->>'stamina_max_ms'`, [HUNTER])),
        envCap: Number(env.stamina && env.stamina.max_ms),
        rest: Number(town.stamina && town.stamina.ms),
        analyzer: env.hunt_analyzer && env.hunt_analyzer.tier === 'premium',
        analyzerRpc: !!rpc && rpc.ok === true && rpc.tier === 'premium',
        login: town.login && town.login.premium === true,
        claim: !!claim && claim.ok === true ? 'ok' : String(claim && claim.error),
        owned: prem.every((r) => town.outfit && Array.isArray(town.outfit.owned) && town.outfit.owned.includes(r.outfit_id)),
        outfit: !!outfit && outfit.ok === true ? 'ok' : String(outfit && outfit.error),
      };
    };
    const want = (on) => ({ section: on, perks: on, client: on, edgeCap: on ? cap.premium : cap.free, envCap: on ? cap.premium : cap.free,
      rest: on ? cap.premium : cap.free, analyzer: on, analyzerRpc: on, login: on, claim: on ? 'ok' : 'premium_required', owned: on,
      outfit: on ? 'ok' : 'not_owned' });
    const diff = (tag, got, exp) => { for (const k of Object.keys(exp)) if (got[k] !== exp[k]) problems.push(`${tag}: ${k} is ${JSON.stringify(got[k])}, want ${JSON.stringify(exp[k])}`); };
    /* ON: every surface premium. The claim is answered before the day check, so OFF still reads premium_required. */
    await flag(true);
    diff('switch on, free hero', await surfaces(), want(true));
    const own = await q(db, 'select user_id from public.player_state where user_id = any ($1::uuid[]) and premium_until is not null', [[HUNTER, TOWN]]);
    const grants = Number(await one(db, `select count(*) from public.player_ledger where user_id = any ($1::uuid[]) and intent = 'premium_grant'`, [[HUNTER, TOWN]]));
    if (own.length || grants) problems.push(`the switch wrote premium: ${own.length} premium_until, ${grants} premium_grant rows`);
    /* OFF: the same heroes are free everywhere. */
    await flag(false);
    diff('switch off, free hero', await surfaces(), want(false));
    /* A real premium_until works alone, and only for its hero. */
    await db.query(`select public.hr_premium_grant($1, 0, now() + interval '1 day', 'beta probe')`, [TOWN]);
    const mine = await one(db, 'select public.hr_state_of($1::uuid, 0)', [TOWN]);
    if (!mine.premium || mine.premium.active !== true || Number(mine.stamina.max_ms) !== cap.premium) problems.push(`own premium with the switch off reads ${JSON.stringify(mine.premium)}`);
    if (await one(db, 'select public.hr_premium_active($1::uuid, 0, now())', [HUNTER])) problems.push('own premium leaked to another hero');
    /* ONE CHECK: no other body reads the column (code, comments stripped) or names the switch. A new premium
       surface that reads premium_until itself goes red here before it can disagree with the switch. */
    const bodies = await q(db, `select p.oid::regprocedure::text as sig, p.prosrc as src from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                                 where n.nspname = 'public' and p.prokind = 'f' and (p.prosrc ~ 'premium_until' or p.prosrc ~ 'beta_premium')`);
    const code = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/--[^\n]*/g, '');
    const READS_COLUMN = new Set(['hr_premium_until(uuid,integer)', 'hr_premium_grant(uuid,integer,timestamp with time zone,text)', 'hr_premium_view(uuid,integer)']);
    for (const b of bodies) {
      if (/(^|[^a-z0-9_])premium_until/.test(code(b.src)) && !READS_COLUMN.has(b.sig)) problems.push(`${b.sig} reads player_state.premium_until past the one check`);
      if (/beta_premium/.test(code(b.src)) && b.sig !== 'hr_premium_until(uuid,integer)') problems.push(`${b.sig} reads the beta switch past the one check`);
    }
    if (!bodies.some((b) => b.sig === 'hr_premium_until(uuid,integer)' && /beta_premium/.test(code(b.src)))) problems.push('hr_premium_until does not read the switch');
    problems.push(...await betaSecondApply(db));
    return problems;
  }),
  PARTY: async (db, M) => inTx(db, async () => {
    const problems = [];
    const h = await hunter(db, M, { party: [{ ...STRONG }, { ...STRONG }] });
    const insts = await one(db, `select count(distinct instance_id)::int from public.hunt_sessions where id = any($1::uuid[])`, [h.sids]);
    if (insts !== 1 || h.inst !== h.party) problems.push(`the party hunts ${insts} instance(s), not its own one`);
    /* A settle missing a member is refused. */
    const partial = await settleTo(db, M, h.from + 120000, { tamper: (c) => { c.members = c.members.slice(0, 1); } });
    if (!partial.res || partial.res.error !== 'member_set') problems.push(`a settle of one member of two answered ${JSON.stringify(partial.res).slice(0, 200)}`);
    /* ONE SIMULATION OWNER (Tyler 10-18 C): both members settle the SAME window at
       once — each read and proposal is the whole instance — and the second commit
       answers replayed: one ledger set, nothing paid twice. A retried window too. */
    const exec = makeExec(db);
    const at = h.from + 120000;
    const planA = await M.HS.readHuntSettle({ exec, user: UIDS[0], slot: 0, grounds: groundsOf(M), atMs: at }, 'tick');
    const planB = await M.HS.readHuntSettle({ exec, user: UIDS[1], slot: 0, grounds: groundsOf(M), atMs: at }, 'tick');
    if (planA.answer || planB.answer) return [...problems, `CONTROL: a member's read answered ${JSON.stringify(planA.answer || planB.answer).slice(0, 200)}`];
    const pA = await M.HS.proposeHuntSettle(planA, planA.toMs, 0);
    const pB = await M.HS.proposeHuntSettle(planB, planB.toMs, 0);
    if (pA.commit.members.length !== 2 || pB.commit.members.length !== 2) problems.push('a member\'s settle did not carry the whole party');
    const rows = async () => one(db, 'select count(*)::int from public.player_ledger where session_id = any($1::uuid[])', [h.sids]);
    const ca = await M.HS.commitHuntSettle(exec, { ...pA.commit, project: null });
    const after = await rows();
    const cb = await M.HS.commitHuntSettle(exec, { ...pB.commit, project: null });
    const again = await M.HS.commitHuntSettle(exec, { ...pA.commit, project: null });
    if (!ca || ca.ok !== true || ca.stage === 'replayed') problems.push(`the first member's settle answered ${JSON.stringify(ca).slice(0, 200)}`);
    if (!cb || cb.stage !== 'replayed' || !again || again.stage !== 'replayed') problems.push(`a concurrent / retried settle of the same window answered ${JSON.stringify(cb).slice(0, 120)} / ${JSON.stringify(again).slice(0, 120)}, not replayed`);
    if (await rows() !== after || !(after > 0)) problems.push(`the ledger moved ${after} -> ${await rows()} on a replayed window`);
    await run(db, M, h.from, ticksOf(90000, SPAN_MS));
    const a = await snapshot(db, h.sids[0], UIDS[0]); const b = await snapshot(db, h.sids[1], UIDS[1]);
    if (!(a.tally.kills > 0) || a.tally.kills !== b.tally.kills) problems.push(`the party journalled kills ${a.tally.kills} / ${b.tally.kills}`);
    if (!(a.tally.coins > 0 && b.tally.coins > 0) || Math.abs(a.tally.coins - b.tally.coins) > a.tally.kills) problems.push(`gold ${a.tally.coins} / ${b.tally.coins} is not split evenly`);
    if (a.instance.world !== b.instance.world || a.instance.world_swing !== b.instance.world_swing) problems.push('the two members see two worlds');
    const units = new Set([a.session.unit, b.session.unit]);
    if (units.size !== 2 || units.has(null)) problems.push(`the members' units are ${[...units]}`);
    return problems;
  }),
  /* MEMBER-STATE (2027-02-02-settle-cost.sql): the read hands each member its ENGINE INPUTS (hr_hunt_member_state),
     not its envelope. (1) For heroes that exercise every field (a carried remainder, buffs live and spent, deaths
     today and before, HP stored above the derived max, premium, a purse), the engine input built from the lean state
     is the one built from hr_state_of, in one statement. (2) THE PROPOSAL: three windows of a three-hero party
     proposed from the lean read and from a twin read that hands members hr_state_of are byte-identical — every
     member's delta, session half, analyzer, version and derived intent key, and the world — so what lands is too. */
  'MEMBER-STATE': async (db, M) => inTx(db, async () => {
    const problems = [];
    const EV = await import(pathToFileURL(join(M.root, FN, 'envelope.js')).href);
    const h = await hunter(db, M, { party: [{ ...STRONG }, { ...STRONG, premium: true, skillsXp: { magic: 777 } }, { ...STRONG }] });
    await db.query(`update public.player_state set hp = 99999, buffs = $2::jsonb where user_id = $1 and slot = 0`, [UIDS[1], JSON.stringify([
      { type: 'regen', magnitude: 3, until: new Date(Date.now() + 1200000).toISOString(), from: new Date(Date.now() - 60000).toISOString(), scale: 1.25 },
      { type: 'atk', magnitude: 2, until: new Date(Date.now() - 300000).toISOString() }])]);
    await db.query(`update public.player_skills set xp_frac = 0.4375 where user_id = $1 and slot = 0 and skill_id = 'melee'`, [UIDS[1]]);
    await db.query(`insert into public.player_progress (user_id, slot, kind, key, period_key, value) values ($1, 0, 'stat', 'deaths', '', 4),
                      ($1, 0, 'stat', 'deaths', public.hr_utc_day_key(now()), 2) on conflict (user_id, slot, kind, key, period_key) do update set value = excluded.value`, [UIDS[1]]);
    const pick = (env) => {
      const e = EV.engineInputsFromEnvelope(env, 0);
      return { ok: env.ok, version: env.version, skills: e.skills, xpFrac: e.xpFrac, levelXp: e.levelXp, hp: e.hp, gold: e.gold,
        equipment: e.equipment, inventory: e.inventory, buffs: e.buffs, deathsTodayBefore: e.deathsTodayBefore,
        deathsLifetimeBefore: e.deathsLifetimeBefore, hearthfindReady: e.hearthfindReady, relic: env.account_bestiary ?? null,
        /* the bag's cap the engine reads (1094-bag-full-ends-hunt.sql; hunt-settle.js memberInput) */
        bankCap: (env.state && env.state.bank_cap) ?? null };
    };
    for (const u of UIDS.slice(0, 3)) {
      const [r] = await q(db, 'select public.hr_state_of($1::uuid, 0) as full, public.hr_hunt_member_state($1::uuid, 0) as lean', [u]);
      if (canon(pick(r.lean)) !== canon(pick(r.full))) problems.push(`hero ${u.slice(-2)}: the lean engine input differs from hr_state_of's ${firstDiff(canon(pick(r.full)), canon(pick(r.lean)))}`);
    }
    const [x] = await q(db, 'select public.hr_hunt_member_state($1::uuid, 0) as lean', [UIDS[1]]);
    const st = (x.lean && x.lean.state) || {};
    if (!(st.hp < 99999 && st.deaths_today === 2 && st.deaths_lifetime === 4 && (x.lean.buffs || []).length === 2
          && Number(x.lean.skills.melee.frac) === 0.4375)) problems.push(`CONTROL: the dressed hero does not exercise every field: ${JSON.stringify(st)}`);
    /* THE TWIN READ: today's body with each member's state = hr_state_of (the pre-image's line), as hr_engine. */
    const def = String(await one(db, `select pg_get_functiondef('public.hr_hunt_instance_read(uuid,integer)'::regprocedure)`)).split(String.fromCharCode(13)).join('');
    const twin = def.replace('public.hr_hunt_instance_read(', 'public.hr_hunt_instance_read_full(')
      .replace("public.hr_hunt_member_state(h.user_id, h.slot)))", "public.hr_state_of(h.user_id, h.slot)))");
    if (twin === def || twin.includes('hr_hunt_member_state(h.')) return [...problems, 'HARNESS: the twin read could not be built from the live body'];
    await db.exec(twin);
    await db.exec('grant execute on function public.hr_hunt_instance_read_full(uuid, integer) to hr_engine');
    const exec = makeExec(db);
    const full = (sql, p) => exec(sql.replace('public.hr_hunt_instance_read(', 'public.hr_hunt_instance_read_full('), p);
    for (let w = 1; w <= 3; w++) {
      const at = h.from + w * 90000;
      const lean = await M.HS.readHuntSettle({ exec, user: UID, slot: 0, grounds: groundsOf(M), atMs: at }, 'tick');
      const fat = await M.HS.readHuntSettle({ exec: full, user: UID, slot: 0, grounds: groundsOf(M), atMs: at }, 'tick');
      if (lean.answer || fat.answer) return [...problems, `CONTROL: window ${w} answered ${JSON.stringify((lean.answer || fat.answer)).slice(0, 200)}`];
      const pl = await M.HS.proposeHuntSettle(lean, lean.toMs, 0);
      const pf = await M.HS.proposeHuntSettle(fat, fat.toMs, 0);
      if (!pl.out.accrued) return [...problems, `CONTROL: window ${w} accrued nothing (${pl.out.reason})`];
      if (canon(pl.commit) !== canon(pf.commit)) problems.push(`window ${w}: the lean read proposed a different commit ${firstDiff(canon(pf.commit), canon(pl.commit))}`);
      const res = await M.HS.commitHuntSettle(exec, { ...pl.commit, project: null });
      if (!res || res.ok !== true) return [...problems, `CONTROL: window ${w} was refused: ${JSON.stringify(res).slice(0, 200)}`];
    }
    return problems;
  }),
  /* TALENTS-LIT (1946-talent-roads.sql; 1141-talents-armed.sql): THE SETTLE READS THE BUILD. The data's switch and the chain's agree. A hero whose
     Level was written while the switch was off (nothing learned; auto-spend on, the column's default) reads its Level's points in its envelope and
     the build they make placed along the first Road of its weapon; the member read hands the engine its empty rows and the setting, and its first
     window plays exactly as the same hero with that build written (src/core/roads.js standingBuild): no hero is weaker for points it holds.
     Auto-spend off plays none, another Road plays otherwise, and the switch off plays as none. */
  'TALENTS-LIT': async (db, M) => inTx(db, async () => {
    const problems = [], { R, D } = await roadsMods(M);
    const chain = await one(db, 'select live from public.hr_talent_config where id');
    if (chain !== (D.ROAD_RULES.live === true)) problems.push(`the chain's switch (${chain}) is not the data's (src/data/roads.js ROAD_RULES.live ${D.ROAD_RULES.live}): regenerate the catalogue`);
    await db.query('update public.hr_talent_config set live = false where id');
    /* on the Danger scale (the real Meadowbrook Thicket), where every step of the amount pipeline plays */
    const h = await hunter(db, M, { ...STRONG, realGround: true, hunt: TALENT_GROUND, beforeEnter: async () => {
      await db.query('update public.hr_talent_config set live = true where id');
      await db.query('update public.player_state set talent_auto = true where user_id = $1 and slot = 0', [UID]);
    } });
    if (await learnedOf(db)) return ['CONTROL: the Level written in the dark learned ' + JSON.stringify(await learnedOf(db))];
    const env = await one(db, 'select public.hr_state_of($1::uuid, 0)', [UID]), tl = env.talents, hand = tl && tl.hand;
    if (hand !== M.ROLES.disciplineOf(M.ROLES.wornRoleKey(env.equipment || {}, M.ITEMS))) problems.push(`the envelope's weapon type is ${hand}, not the worn weapon's`);
    const road = R.standingBuild(R.buildOn({ auto: true }, hand), 25), other = D.roadsOf(hand).find((r) => r.id !== road.follow).id;
    if (canon(tl.points) !== canon({ ...R.pointsAt(25), both: 0 }) || tl.auto !== true || tl.asks !== false || canon(tl.weapons) !== canon({ [hand]: rowOf(road) }) || canon(tl.hearth) !== canon(road.hearth)) {
      problems.push(`the hero's Talents read ${JSON.stringify(tl)}: want Level 25's points placed along ${road.follow}`);
    }
    const lean = await one(db, 'select public.hr_hunt_member_state($1::uuid, 0)', [UID]);
    if (canon(lean.talents) !== canon({ live: true, auto: true, weapons: {}, hearth: {}, favored: null, expertise: null })) problems.push(`the member read hands the engine ${JSON.stringify(lean.talents)}`);
    const at = h.from + 90000;
    const propose = async (state, auto) => {
      await db.query('delete from public.hero_talents where user_id = $1 and slot = 0', [UID]);
      if (state) await db.query('insert into public.hero_talents (user_id, slot, weapons, hearth) values ($1, 0, $2::jsonb, $3::jsonb)', [UID, JSON.stringify({ [hand]: rowOf(state) }), JSON.stringify(state.hearth)]);
      await db.query('update public.player_state set talent_auto = $2 where user_id = $1 and slot = 0', [UID, auto]);
      const plan = await M.HS.readHuntSettle({ exec: makeExec(db), user: UID, slot: 0, grounds: groundsOf(M), atMs: at }, 'tick');
      if (plan.answer) throw new Error('CONTROL: the window answered ' + JSON.stringify(plan.answer).slice(0, 200));
      const p = await M.HS.proposeHuntSettle(plan, plan.toMs, 0);
      if (!p.out.accrued) throw new Error('CONTROL: the window accrued nothing (' + p.out.reason + ')');
      return canon(p.commit);
    };
    const banked = await propose(null, true), written = await propose(road, true), byHand = await propose(road, false), off = await propose(null, false);
    if (banked !== written) problems.push(`the hero with auto-spend on played otherwise than the same hero with the build written: weaker for its banked points ${firstDiff(written, banked)}`);
    if (byHand !== written) problems.push(`the same build with auto-spend off played otherwise ${firstDiff(written, byHand)}`);
    if (off === banked) problems.push('CONTROL: auto-spend off with nothing learned played as the build: a Talent moves no hunt');
    if (await propose(R.standingBuild(R.buildOn({ auto: true, weapons: { [hand]: { follow: other } } }, hand), 25), false) === banked) problems.push(`the Road ${other} played as ${road.follow}`);
    await propose(road, true);
    await db.query('update public.hr_talent_config set live = false where id');
    /* (off is a hero with nothing learned, who still has its weapon type's Armor Expertise: 3195-armor-expertise.sql) */
    const dark = await propose(road, true);
    if (dark !== await propose(null, false)) problems.push('the switch off did not play as a hero with no Talents');
    if (dark === off) problems.push('a hero that chose no Armor Expertise played as one with none');
    return problems;
  }),
  /* BOTH-PATH-TALENTS (Security 2026-12-04 part C, C-2's lighting note; CLAUDE.md §4): auto-spend's points of a Level are written at the commit,
     the window's END, which the tick's 90 s windows (browser closed) and a player's irregular instants (viewed) place apart; the engine places
     them from the swing the Level arrives. A Level 29 hero with its points banked, 300 XP short of 30 (whose point is a big one: a small one can be lost in whole points of damage), auto-spend on, with nothing learned and
     with a hand-made start on another Road it chose to follow: both timelines write the same rows and the same build, the one
     src/core/roads.js places at that Level. */
  'BOTH-PATH-TALENTS': async (db, M) => inTx(db, async () => {
    const problems = [], { R, D } = await roadsMods(M);
    const step = M.XP.charXpForLevel(30) - M.XP.charXpForLevel(29);
    const odd = (from) => [from + 7001, from + 33333, from + 61234, from + 200001, from + 333333, from + SPAN_MS];
    for (const way of ['nothing learned', 'a Road of its own']) {
      await db.query('savepoint s0_way');
      await db.query('update public.hr_talent_config set live = false where id');
      let hand = null, mine = {};
      const h = await hunter(db, M, { ...STRONG, level: 29, realGround: true, hunt: TALENT_GROUND, levelXpOver: step - 300, beforeEnter: async () => {
        await db.query('update public.hr_talent_config set live = true where id');
        hand = await one(db, 'select d.discipline from public.hr_talent_disciplines d where d.role_key = public.hr_hunt_weapon_of($1::uuid, 0)', [UID]);
        if (way !== 'nothing learned') {
          const r = D.roadsOf(hand)[2];
          mine = { steps: { [r.id]: 4 }, picks: { [r.id + '.c1']: r.c1[1].id }, both: [], bonus: {}, follow: r.id };
          await db.query('insert into public.hero_talents (user_id, slot, weapons) values ($1, 0, $2::jsonb)', [UID, JSON.stringify({ [hand]: mine })]);
        }
        await db.query('update public.player_state set talent_auto = true where user_id = $1 and slot = 0', [UID]);
      } });
      const go = async (cuts) => {
        await run(db, M, h.from, cuts);
        return { s: await snapshot(db, h.sid, UID), n: await learnedOf(db) };
      };
      await db.query('savepoint s1_talents');
      const a = await go(ticksOf(90000, SPAN_MS));
      await db.query('rollback to savepoint s1_talents');
      const b = await go(odd);
      const lv = M.XP.charLevelFromXp(Number(a.s.level_xp));
      if (!(lv >= 30)) return [`CONTROL: the hero ended at Level ${lv}, want a Level inside the hunt`];
      const want = R.standingBuild(R.buildOn({ auto: true, weapons: { [hand]: mine } }, hand), lv);
      if (!a.n || canon(a.n.weapons) !== canon({ [hand]: { ...rowOf(want), ...(mine.follow ? { follow: mine.follow } : {}) } }) || canon(a.n.hearth) !== canon(want.hearth)) {
        problems.push(`${way}: at Level ${lv} the server holds ${JSON.stringify(a.n)}, not the engine's ${JSON.stringify(want)}`);
      }
      if (canon(a) !== canon(b)) problems.push(`${way}: a hunt with a Level under auto-spend, settled at a player's instants, wrote other rows than the tick's ${firstDiff(canon(a), canon(b))}`);
      await db.query('rollback to savepoint s0_way');
    }
    return problems;
  }),
  /* TALENTS-IN-HUNT (1366-talents-in-hunt.sql, 1946-talent-roads.sql): a point learned in a hunt counts from the seed horizon, as a bar edit does
     (1005), so the fight the browser was already shown stays. On the Danger scale (TALENTS-LIT's ground), a Level 25 hero with nothing learned,
     settled every 10 s to a minute in, where the player turns auto-spend on, or learns its points by hand. Up to the hold's end the hunt is the one
     with no press; the first window past it plays the build, and from one cut there THE HUNT VIEWED (10 s) and THE BROWSER CLOSED (90 s windows)
     write the same rows. A closed window across the hold's end keeps the build it started with (1005's rule: the first window past it), then counts.
     A RESET, A SWITCHED PICK AND ANOTHER BUILD ARE MADE IN TOWN (the approved table, Tyler 2026-12-23; before it 1491 held a Reset): pressed in the
     hunt each answers hunt_open, and the hunt is the one with no press. */
  'TALENTS-IN-HUNT': async (db, M) => inTx(db, async () => {
    const problems = [], { R, D } = await roadsMods(M), BASE = Date.UTC(2026, 9, 15, 12, 0, 0);
    const pinNow = (ms) => db.query(`select set_config('hr.test_now', $1, true)`, [new Date(ms).toISOString()]);
    await pinNow(BASE);
    const as = async (sql, args) => {
      await db.query('delete from public.hr_rate_counters');
      await asUser(db, UID);
      try { return await one(db, sql, args); } finally { await db.query("select set_config('request.jwt.claim.sub', '', true)"); }
    };
    let hand = null;
    const h = await hunter(db, M, { ...STRONG, realGround: true, hunt: TALENT_GROUND, fromMs: BASE, beforeEnter: async () => {
      await db.query('update public.hr_talent_config set live = true where id');
      hand = await one(db, 'select d.discipline from public.hr_talent_disciplines d where d.role_key = public.hr_hunt_weapon_of($1::uuid, 0)', [UID]);
      await db.query('delete from public.hero_talents where user_id = $1 and slot = 0', [UID]);
      await db.query('update public.player_state set talent_auto = null where user_id = $1 and slot = 0', [UID]);
    } });
    const PRESS = h.from + 61000, END = h.from + 400000, r0 = D.roadsOf(hand)[0], full = R.standingBuild(R.buildOn({ auto: true }, hand), 25);
    const steps = (from, to, ms) => Array.from({ length: Math.ceil((to - from) / ms) }, (_, i) => Math.min(from + (i + 1) * ms, to));
    const learn = (b) => ['select public.hr_talent_learn(0, $2, $3::jsonb, $4::jsonb, null, $1::uuid)', hand, JSON.stringify(rowOf(b)), JSON.stringify(b.hearth)];
    const WAYS = { 'auto-spend': [['select public.hr_talent_auto_set(0, $2, $3, $1::uuid)', hand, r0.id]], 'points by hand': [learn(full)] };
    const play = async (press, ms, cut, error) => {
      await db.query('savepoint tih');
      try {
        await run(db, M, h.from, () => steps(h.from, h.from + 60000, 10000), { clock: pinNow });
        await pinNow(PRESS);
        for (const [sql, ...args] of press) {
          const r = await as(sql, [idem(), ...args]);
          if (!r || (error ? r.error !== error : r.ok !== true)) throw new Error(`harness: ${sql} in a hunt answered ${JSON.stringify(r).slice(0, 200)}`);
        }
        const until = Number(await one(db, 'select (extract(epoch from max(until)) * 1000)::float8 from public.hunt_setup_holds where session_id = $1', [h.sid]));
        const held = press.length && !error ? Math.floor(until) : HELD, at = async (t) => {
          await db.query('savepoint tih_at');
          await run(db, M, h.from, () => [t], { clock: pinNow });
          const c = canon(await snapshot(db, h.sid, UID));
          await db.query('rollback to savepoint tih_at');
          return c;
        };
        const shown = await at(held), across = await at(h.from + 150000);
        await run(db, M, h.from, () => (cut ? [...steps(h.from + 60000, held + 1, ms), ...steps(held + 1, END, ms)] : steps(h.from + 60000, END, ms)), { clock: pinNow });
        return { until, shown, across, end: canon(await snapshot(db, h.sid, UID)) };
      } finally { await db.query('rollback to savepoint tih'); }
    };
    let HELD = null, none = null;
    for (const [way, press] of Object.entries(WAYS)) {
      const viewed = await play(press, 10000, true);
      if (!(viewed.until - PRESS >= 30000)) { problems.push(`${way}: the press holds the fight to ${viewed.until - PRESS} ms on, want the seed horizon`); continue; }
      HELD = Math.floor(viewed.until);
      none = none || await play([], 10000, true);
      const closed = await play(press, 90000, true), tick = await play(press, 90000, false);
      if (viewed.shown !== none.shown) problems.push(`${way}: pressed in a hunt it moved the fight already shown: ${firstDiff(none.shown, viewed.shown)}`);
      if (tick.across !== none.across) problems.push(`${way}: a closed window across the hold's end played another build: ${firstDiff(none.across, tick.across)}`);
      if (viewed.end === none.end) problems.push(`${way}: the press never counted in the hunt viewed`);
      if (tick.end === none.end) problems.push(`${way}: the press never counted with the browser closed`);
      if (closed.end !== viewed.end) problems.push(`${way}: the browser closed wrote other rows than the hunt viewed: ${firstDiff(viewed.end, closed.end)}`);
    }
    /* in town alone: the hero with its points learned, and a saved build of another Road */
    const other = R.standingBuild(R.buildOn({ auto: true, weapons: { [hand]: { follow: D.roadsOf(hand)[1].id } } }, hand), 25);
    await db.query('insert into public.hero_talents (user_id, slot, weapons, hearth) values ($1, 0, $2::jsonb, $3::jsonb)', [UID, JSON.stringify({ [hand]: rowOf(full) }), JSON.stringify(full.hearth)]);
    await db.query('insert into public.hero_talent_builds (user_id, slot, id, weapon, build, hearth, used, learned) values ($1, 0, 1, $2, $3::jsonb, $4::jsonb, false, false)', [UID, hand, JSON.stringify(rowOf(other)), JSON.stringify(other.hearth)]);
    const c1 = r0.id + '.c1', switched = { ...full, picks: { ...full.picks, [c1]: r0.c1.find((t) => t.id !== full.picks[c1]).id } };
    const still = await play([], 90000, false);
    for (const [name, press] of Object.entries({ 'a Reset': ['select public.hr_talent_reset(0, 0, $1::uuid)'], 'a switched pick': learn(switched), 'another build': ['select public.hr_talent_build_use(0, 1, 0, $1::uuid)'] })) {
      if ((await play([press], 90000, false, 'hunt_open')).end !== still.end) problems.push(`${name} refused in a hunt moved the hunt`);
    }
    return problems;
  }),
  /* TICK-ONE-READ (2027-02-02-settle-cost.sql), THE BROWSER CLOSED: one world-tick fire over a three-hero party's three
     selectors (the roster packs an instance whole) reads the instance ONCE and commits it ONCE; the other two answer
     `instance_settled`, every member's session is settled to the instance's clock, and the tick builds no envelope.
     A backlog past the span cap is one slice a fire (never one per member: a body's engine CPU), the rest the next. */
  'TICK-ONE-READ': async (db, M) => inTx(db, async () => {
    const problems = [];
    const h = await hunter(db, M, { party: [{ ...STRONG }, { ...STRONG }, { ...STRONG }] });
    await db.query('update public.hr_tick_config set enabled = true where id');
    const base = makeExec(db);
    const seen = [];
    const exec = async (sql, p) => { seen.push(String(sql)); return base(sql, p); };
    const count = (needle) => seen.filter((s) => s.includes(needle)).length;
    const sel = h.sids.map((sid, i) => ({ user_id: UIDS[i], slot: 0, session_id: sid }));
    const fire = async (atMs) => (await M.TK.runTick({ exec, grounds: groundsOf(M), atMs,
      body: { op: 'tick', roster: [], cadence_ms: 10000, flush_ms: 90000, hunts: sel } })).body.hunts || {};
    const clocks = async () => q(db, `select (select floor(extract(epoch from settled_to) * 1000)::bigint from public.hunt_instances where id = $2) as inst,
                                       array_agg(floor(extract(epoch from h.settled_to) * 1000)::bigint order by h.user_id) as seats
                                  from public.hunt_sessions h where h.id = any($1::uuid[])`, [h.sids, h.inst]).then((r) => r[0]);
    const f1 = await fire(h.from + 90000);
    if (count('hr_hunt_instance_read(') !== 1 || count('hr_hunt_apply_instance(') !== 1) {
      problems.push(`one fire over the party read the instance ${count('hr_hunt_instance_read(')} time(s) and committed it ${count('hr_hunt_apply_instance(')} time(s), not once each`);
    }
    if (count('hr_state_of(') !== 0) problems.push(`the tick built ${count('hr_state_of(')} envelope(s) nobody reads`);
    if (f1.settled !== 1 || f1.nothing !== 2 || (f1.reasons || {}).instance_settled !== 2) problems.push(`the fire answered ${JSON.stringify(f1)}`);
    const c1 = await clocks();
    if (!(Number(c1.inst) > h.from) || c1.seats.some((s) => Number(s) !== Number(c1.inst))) problems.push(`the members' clocks ${JSON.stringify(c1)} are not the instance's`);
    /* THE BACKLOG: 20 minutes owed, past the span cap: ONE slice a fire (the other selectors `instance_settled`, so
       the body's engine work is one slice, not one per member), the rest the next fires', slice by slice
       (lane/c-tick-span: at the 3 min span 20 min is seven fires, never one more). */
    const span = M.HS.HUNT_SETTLE_SPAN_MS;
    const end = Number(c1.inst) + 20 * 60000;
    const want = Math.ceil((end - Number(c1.inst)) / span);
    let at = Number(c1.inst);
    let fires = 0;
    for (; fires < want + 2 && end - at >= 2000; fires++) {
      seen.length = 0;
      const f = await fire(end);
      const c = await clocks();
      const moved = Number(c.inst) - at;
      if (f.settled !== 1 || (f.reasons || {}).instance_settled !== 2 || count('hr_hunt_apply_instance(') !== 1) {
        problems.push(`fire ${fires + 1} over a party behind its span cap committed ${count('hr_hunt_apply_instance(')} slice(s): ${JSON.stringify(f)} — one a fire`);
        break;
      }
      /* every slice but the last is one whole span (a swing boundary short of it at most) */
      if (!(moved <= span && (moved > span - 2000 || end - Number(c.inst) < 2000))) problems.push(`fire ${fires + 1} settled ${moved} ms, not one ${span} ms slice`);
      if (c.seats.some((x) => Number(x) !== Number(c.inst))) problems.push(`after fire ${fires + 1} the members' clocks ${JSON.stringify(c)} are not the instance's`);
      at = Number(c.inst);
    }
    if (fires !== want || !(end - at >= 0 && end - at < 2000)) problems.push(`20 min owed took ${fires} fire(s) (want ${want}: one ${span} ms slice each) and ${end - at} ms are still owed`);
    return problems;
  }),
  /* VIEWED-ENVELOPE (2027-02-02-settle-cost.sql), THE HUNT VIEWED: the player's own settle reads no envelope beside the
     instance; a landed window answers the commit's projection, an early answer (nothing yet to settle) reads the
     caller's envelope ONCE and carries it, and the tick door's early answer carries none. */
  'VIEWED-ENVELOPE': async (db, M) => inTx(db, async () => {
    const problems = [];
    /* A minute behind: one viewed settle reaches the server's now, and the next is inside the 15 s floor. */
    const h = await hunter(db, M, { party: [{ ...STRONG, minutesAgo: 1 }, { ...STRONG }] });
    const base = makeExec(db);
    const seen = [];
    const exec = async (sql, p) => { seen.push(String(sql)); return base(sql, p); };
    const envs = () => seen.filter((s) => s.includes('hr_state_of(')).length;
    const player = () => M.HS.settleHunt({ exec, user: UID, slot: 0, mode: 'settle', bucket: null, project: true, live: true, grounds: groundsOf(M) });
    /* THE PEERS' KEYS (lane/d-flat-party-xp, tests/hunt-live.mjs LV-PULL): the viewed commit names every member's frozen-row key as a start
       point read at its window's start freezes it (huntPeerKeys), so the browser can tell a peer's Level or skill gained from its own rows */
    const pre = await M.HS.readHuntSettle({ exec: base, user: UID, slot: 0, grounds: groundsOf(M) }, 'tick');
    const keys = pre && pre.inst && pre.members ? M.HS.huntPeerKeys(pre.inst, pre.members) : null;
    const v1 = await player();
    if (v1.outcome !== 'paid' || !v1.body || !v1.body.state || !v1.body.skills || !v1.body.hunt_check) problems.push(`the viewed settle answered ${v1.outcome}/${v1.reason} without the commit's projection`);
    const named = v1.body && v1.body.hunt_check ? v1.body.hunt_check.peers : null;
    if (!keys || Object.keys(keys).length !== 2 || JSON.stringify(named) !== JSON.stringify(keys)) {
      problems.push(`the viewed commit names the peers' keys ${JSON.stringify(named)}, not those of its window's start ${JSON.stringify(keys)}`);
    }
    if (envs() !== 0) problems.push(`a landed viewed settle read ${envs()} envelope(s) beside the commit's own`);
    seen.length = 0;
    const v2 = await player();
    const [st] = await q(db, 'select public.hr_state_of($1::uuid, 0) as s', [UID]);
    /* (inside this arm's transaction now() stands still, so the second ask is `not_due`: an early answer all the same) */
    if (v2.outcome !== 'nothing' || !['not_due', 'below_min_span'].includes(v2.reason)) problems.push(`CONTROL: the early viewed settle answered ${v2.outcome}/${v2.reason}`);
    if (envs() !== 1 || !v2.body.state || v2.body.version !== st.s.version || v2.body.state.gold !== st.s.state.gold) {
      problems.push(`the early viewed answer read ${envs()} envelope(s) and carries ${JSON.stringify(v2.body.state && { v: v2.body.version, gold: v2.body.state.gold })}, not the caller's (v ${st.s.version})`);
    }
    seen.length = 0;
    const at = Number(await one(db, 'select floor(extract(epoch from settled_to) * 1000)::bigint from public.hunt_instances where id = $1', [h.inst]));
    const t = await M.HS.settleHunt({ exec, user: UID, slot: 0, mode: 'tick', grounds: groundsOf(M), atMs: at });
    if (t.outcome !== 'nothing' || envs() !== 0 || (t.body && 'state' in t.body)) problems.push(`the tick door's early answer (${t.outcome}/${t.reason}) read ${envs()} envelope(s) or carries one`);
    return problems;
  }),
  /* LEAVE-FLOOR (QA pass 11, the stall; hunt-settle.js askOf): a party of two, one presses Leave (its instant 4 to 6 s ahead). VIEWED: until that
     instant its mate's ask inside the floor is answered the start point, the leave in it and the whole character (though the ask holds its
     version), and settles nothing; so is an ask of an instance settled to its own now; a hunt with no world yet, and a door that is not
     viewed, get none. Once the instant has come the ask settles at once, inside the floor, and the leaver's hunt ends. BROWSER CLOSED: the
     tick's settle at that same instant writes the same rows. */
  'LEAVE-FLOOR': async (db, M) => inTx(db, async () => {
    const problems = [];
    /* the leader says The rest hunt on in town, before Enter (1130-lever-sweep.sql: said while the party hunts, it plays from the seed horizon) */
    let line = null;
    const h = await hunter(db, M, { party: [{ ...STRONG, minutesAgo: 2 }, { ...STRONG }], beforeEnter: async () => {
      await asUser(db, UIDS[0]);
      line = await one(db, 'select public.hr_party_leave_together_set(0, false, $1::uuid)', [idem()]);
    } });
    if (!line || line.ok !== true) return ['the leader\'s line was refused: ' + JSON.stringify(line)];
    const now = Math.floor(Number(await one(db, 'select extract(epoch from now()) * 1000')));
    const base = makeExec(db);
    const seen = [];
    const exec = async (sql, p) => { seen.push(String(sql)); return base(sql, p); };
    const commits = () => seen.filter((s) => s.includes('hr_hunt_apply_instance(')).length;
    const have = async () => Number(await one(db, 'select version from public.player_state where user_id = $1 and slot = 0', [UIDS[0]]));
    const ask = async (o) => { seen.length = 0; return M.HS.settleHunt({ exec, user: UIDS[0], slot: 0, mode: 'settle', bucket: null, project: true, live: true, have: await have(), grounds: groundsOf(M), ...o }); };
    const liveOf = (v) => (v && v.body && v.body.hunt_live) || null;
    const at = (ms) => db.query('update public.hunt_sessions set leave_at = to_timestamp($2::double precision / 1000) where id = $1', [h.sids[1], ms]);
    /* the walk in: settled ahead of now and no world */
    await db.query('savepoint walk');
    await db.query(`update public.hunt_instances set settled_to = now() + interval '9 seconds', next_swing_at = now() + interval '9 seconds' where id = $1`, [h.inst]);
    await db.query(`update public.hunt_sessions set hunt_from = now() + interval '9 seconds', settled_to = now() + interval '9 seconds', next_swing_at = now() + interval '9 seconds' where instance_id = $1`, [h.inst]);
    const walk = await ask();
    if (walk.reason !== 'not_due' || liveOf(walk)) problems.push(`a hunt not begun answered ${walk.outcome}/${walk.reason}${liveOf(walk) ? ' with a start point' : ''}`);
    await db.query('rollback to savepoint walk');
    await settleTo(db, M, now - 5000);
    await asUser(db, UIDS[1]);
    const lv = await one(db, 'select public.hr_hunt_leave(0, $1::uuid)', [idem()]);
    await db.query("select set_config('request.jwt.claim.sub', '', true)");
    const leaveAt = Number(await one(db, 'select floor(extract(epoch from leave_at) * 1000)::bigint from public.hunt_sessions where id = $1', [h.sids[1]]));
    if (!lv || lv.ok !== true || !(leaveAt > now + 3000)) return [...problems, `CONTROL: the leave answered ${JSON.stringify(lv).slice(0, 160)} and lands ${leaveAt - now} ms from now`];
    /* pending, not due: the start point */
    const pend = await ask();
    const peer = liveOf(pend) && pend.body.hunt_live.members.find((m) => !m.self);
    if (pend.outcome !== 'nothing' || pend.reason !== 'below_min_span' || !liveOf(pend) || commits() !== 0) problems.push(`a viewed ask inside the floor while a mate's leave was pending answered ${pend.outcome}/${pend.reason}, ${liveOf(pend) ? 'a' : 'no'} start point, ${commits()} commit(s)`);
    else if (!peer || !peer.frozen || peer.frozen.session.leaveAtMs !== leaveAt) problems.push(`the start point's mate leaves at ${peer && peer.frozen && peer.frozen.session.leaveAtMs}, not ${leaveAt}`);
    if (!pend.body.state || pend.body.hunt_slim === true) problems.push('the floor\'s answer while a leave was pending left the character out (its session moved, its version did not)');
    const dark = await ask({ live: undefined });
    if (dark.reason !== 'below_min_span' || liveOf(dark) || commits() !== 0) problems.push(`a collect inside the floor answered ${dark.outcome}/${dark.reason}`);
    /* settled to its own now: early, the start point all the same */
    await db.query('savepoint early');
    await settleTo(db, M, now);
    const early = await ask();
    if (early.outcome !== 'nothing' || early.reason !== 'not_due' || !liveOf(early) || commits() !== 0) problems.push(`a viewed ask of an instance settled past now answered ${early.outcome}/${early.reason}, ${liveOf(early) ? 'a' : 'no'} start point, ${commits()} commit(s)`);
    await db.query('rollback to savepoint early');
    /* due: the ask settles at once, inside the floor */
    await at(now - 2500);
    const rows = async () => Promise.all(h.sids.map((sid, i) => snapshot(db, sid, UIDS[i])));
    await db.query('savepoint due');
    const due = await ask();
    const viewed = await rows();
    if (due.outcome !== 'paid' || commits() !== 1 || viewed[1].session.end_reason !== 'left' || viewed[0].session.ended_at !== null) {
      problems.push(`an ask inside the floor past the leave's instant answered ${due.outcome}/${due.reason}; the leaver ended ${viewed[1].session.end_reason}, the mate ${viewed[0].session.end_reason}`);
    }
    await db.query('rollback to savepoint due');
    const t = await M.HS.settleHunt({ exec: base, user: UIDS[0], slot: 0, mode: 'tick', grounds: groundsOf(M) });
    const closed = await rows();
    if (t.outcome !== 'paid') problems.push(`CONTROL: the tick answered ${t.outcome}/${t.reason}`);
    if (canon(viewed) !== canon(closed)) problems.push(`the leave landed differently viewed and closed ${firstDiff(canon(closed), canon(viewed))}`);
    return problems;
  }),
  /* END-FLOOR (QA pass 12: a boss room's end stood 2.8 to 13.8 s; hunt-settle.js askOf 'look'): a hero dies a few seconds after a save, inside the
     floor. VIEWED: the page asks `end` (request.js readConfirm) once its prediction played it. Before the death's swing the look runs the engine
     and writes nothing (its answer the check, no event, no loot); once the swing is under way it lands the end. The same ask without `end`, and
     one from a door that is not viewed, stay inside the floor; a pending leave that is not due makes no look write. BROWSER CLOSED: the tick's
     windows write the same rows, whatever looks came between. */
  'END-FLOOR': async (db, M) => inTx(db, async () => {
    const problems = [];
    const A = (o) => M.HS.askOf({ nowMs: 10000, fromMs: 4000, minMs: 15000, members: [{ session: {} }], enabled: true, ...o });
    for (const [want, o] of [['floor', {}], ['look', { end: true }], ['floor', { end: 'x' }], ['early', { end: true, nowMs: 4000 }], ['settle', { end: true, nowMs: 19000 }],
      ['settle', { end: true, members: [{ session: { leave_at_ms: 9000 } }] }], ['look', { end: true, members: [{ session: { leave_at_ms: 11000 } }] }]]) {
      if (A(o) !== want) problems.push(`askOf ${JSON.stringify(o)} answered ${A(o)}, not ${want}`);
    }
    for (const [want, c] of [[true, true], ['end', 'end'], [false, 'END'], [false, 1], [false, null], [false, { end: true }], [false, undefined]]) {
      const got = M.REQ.parseIntent({ slot: 0, confirm: c }).confirm;
      if (got !== want) problems.push(`confirm ${JSON.stringify(c)} was read as ${JSON.stringify(got)}`);
    }
    const BASE = Date.UTC(2026, 9, 15, 12, 0, 0);
    const pinNow = (ms) => db.query(`select set_config('hr.test_now', $1, true)`, [new Date(ms).toISOString()]);
    const onClock = { clock: pinNow };
    await pinNow(BASE);
    const h = await hunter(db, M, { ...DOOMED, deadly: false, row: longDoomRow, hp: null, fromMs: BASE });
    const look = () => snapshot(db, h.sid, UIDS[0]);
    const base = makeExec(db);
    const seen = [];
    const exec = async (sql, p) => { seen.push(String(sql)); return base(sql, p); };
    const commits = () => seen.filter((s) => s.includes('hr_hunt_apply_instance(')).length;
    const ask = async (t, o) => { await pinNow(t); seen.length = 0;
      return M.HS.settleHunt({ exec, user: UIDS[0], slot: 0, mode: 'settle', bucket: null, project: true, live: true, end: true, grounds: groundsOf(M), atMs: t, ...o }); };
    const at = async (fn) => { await db.query('savepoint ef'); try { return await fn(); } finally { await db.query('rollback to savepoint ef'); } };
    const same = (s) => JSON.stringify([s.events, s.death_xp, s.level_xp, s.session.end_reason, s.session.ended_at]);
    const control = await at(async () => { await run(db, M, h.from, ticksOf(90000, SPAN_MS), onClock); return look(); });
    const E = Date.parse(control.session.ended_at), deathAt = Date.parse((((control.events) || []).find((e) => e[0] === 'death') || [])[1]);
    if (control.session.end_reason !== 'died' || !(deathAt - h.from > 60000)) return [...problems, `CONTROL: the hero ended ${control.session.end_reason} ${deathAt - h.from} ms in`];
    /* the death's swing starts at the boundary before it; the last save lands 6 s ahead of that boundary, so every ask below is inside the floor */
    const swing = deathAt - ((deathAt - h.from) % 2000), save = swing - 6000;
    const before = () => run(db, M, h.from, (f) => [...ticksOf(10000, SPAN_MS)(f).filter((t) => t < save), save], onClock);
    const early = await at(async () => { await before(); const was = canon(await look()); const v = await ask(swing - 1000); return { v, commits: commits(), moved: canon(await look()) !== was }; });
    if (early.v.outcome !== 'confirmed' || early.commits !== 0 || early.moved) problems.push(`a look with no end there answered ${early.v.outcome}/${early.v.reason} with ${early.commits} commit(s)${early.moved ? ', rows moved' : ''}`);
    if (!early.v.body.hunt_check || early.v.body.hunt_events || early.v.body.hunt_track || early.v.body.hunt_live) problems.push('a look with no end there answered ' + Object.keys(early.v.body).join());
    for (const [what, o] of [['not asked so', { end: undefined }], ['a confirm', { end: undefined, confirm: true }], ['a door that is not viewed', { live: undefined }]]) {
      const v = await at(async () => { await before(); const r = await ask(deathAt + 100, o); return { r, n: commits() }; });
      if (v.r.reason !== 'below_min_span' || v.n !== 0) problems.push(`the death inside the floor, ${what}: ${v.r.outcome}/${v.r.reason}, ${v.n} commit(s)`);
    }
    const leave = await at(async () => { await before();
      await db.query('update public.hunt_sessions set leave_at = to_timestamp($2::double precision / 1000) where id = $1', [h.sid, swing + 30000]);
      const v = await ask(swing - 1000); return { v, n: commits() }; });
    if (leave.v.outcome !== 'confirmed' || leave.n !== 0) problems.push(`a look while a leave pends answered ${leave.v.outcome}/${leave.v.reason} with ${leave.n} commit(s)`);
    /* VIEWED: the look that wrote nothing, then the one the page sends with the death on screen */
    const viewed = await at(async () => { await before(); await ask(swing - 1000); const v = await ask(deathAt + 100); return Object.assign(await look(), { v, n: commits() }); });
    if (viewed.v.outcome !== 'paid' || viewed.n !== 1 || viewed.v.ended !== 'died') problems.push(`a look at the death answered ${viewed.v.outcome}/${viewed.v.reason} (ended ${viewed.v.ended}) with ${viewed.n} commit(s)`);
    if (Date.parse(viewed.session.ended_at) !== E) problems.push(`the look ended the hunt at ${viewed.session.ended_at}, not ${control.session.ended_at}`);
    if (same(viewed) !== same(control)) problems.push(`viewed and closed wrote other rows: ${firstDiff(same(control), same(viewed))}`);
    const closed = await at(async () => { await before(); await ask(swing - 1000); await run(db, M, h.from, () => [save + 90000], onClock); return look(); });
    if (same(closed) !== same(control)) problems.push(`the browser closed after a look wrote other rows: ${firstDiff(same(control), same(closed))}`);
    return problems;
  }),
  /* BOSS-SAVE (Tyler 2026-12-23: Chief Coppercap fell and his loot was shown a minute later, with the flush; hunt-settle.js savesNow, lookDue): a
     boss's kill is saved by the first viewed ask after it. VIEWED: a confirm past the floor checks alone before his swing and saves after it; inside
     the floor a confirm still gets the start point, and an `end` ask checks alone before his swing and saves after it. A rat's kill saves nothing.
     BROWSER CLOSED: the tick's 90 s windows write the same rows. */
  'BOSS-SAVE': async (db, M) => inTx(db, async () => {
    const problems = [];
    const BASE = Date.UTC(2026, 9, 15, 12, 0, 0);
    const pinNow = (ms) => db.query(`select set_config('hr.test_now', $1, true)`, [new Date(ms).toISOString()]);
    const onClock = { clock: pinNow };
    await pinNow(BASE);
    const row = () => { const g = groundRow(); return { ...g, pockets: g.pockets.map((p, i) => (i === 0 ? { ...p, spawns: [{ monster: 'rat_king', x: 14, y: 3 }] } : { ...p, spawns: p.spawns.map((x) => ({ ...x, monster: 'rat' })) })) }; };
    const h = await hunter(db, M, { ...STRONG, level: 80, bag: [{ item: 'cooked_shrimp', qty: 25 }], row, fromMs: BASE });
    const look = () => snapshot(db, h.sid, UIDS[0]);
    const base = makeExec(db);
    const seen = [];
    const exec = async (sql, p) => { seen.push(String(sql)); return base(sql, p); };
    const commits = () => seen.filter((x) => x.includes('hr_hunt_apply_instance(')).length;
    const ask = async (t, o) => { await pinNow(t); seen.length = 0;
      const v = await M.HS.settleHunt({ exec, user: UIDS[0], slot: 0, mode: 'settle', bucket: null, project: true, live: true, grounds: groundsOf(M), atMs: t, ...o });
      return { v, n: commits() }; };
    const at = async (fn) => { await db.query('savepoint bs'); try { return await fn(); } finally { await db.query('rollback to savepoint bs'); } };
    /* his death, and every rat's, from a plain ask's own window */
    const kills = await at(async () => { const { v } = await ask(h.from + 118000, {}); const u = v.body.hunt_units || {};
      return (v.body.hunt_events || []).filter((e) => e.type === 'kill').map((e) => ({ at: e.atMs, kind: (u[e.t] || [])[0] })); });
    const king = kills.find((k) => k.kind === 'rat_king');
    if (!king || !(king.at - h.from > 30000) || !kills.some((k) => k.kind === 'rat' && k.at < king.at)) return [`CONTROL: the king fell ${king ? king.at - h.from : 'never'} ms in, of ${JSON.stringify(kills.map((k) => [k.at - h.from, k.kind]))}`];
    const swing = king.at - ((king.at - h.from) % 2000), END = 540000;
    const savedAt = (t) => run(db, M, h.from, (f) => [...ticksOf(10000, END)(f).filter((x) => x < t), t], onClock);
    const want = (what, x, outcome, n) => { if (x.v.outcome !== outcome || x.n !== n) problems.push(`${what} answered ${x.v.outcome}/${x.v.reason} with ${x.n} commit(s), want ${outcome} with ${n}`); };
    /* the two rats before him: a lesser kill waits for the flush */
    want('a confirm with only rats dead', await at(() => ask(h.from + 18000, { confirm: true })), 'confirmed', 0);
    /* PAST THE FLOOR (saved 24 s before his swing), then INSIDE IT (6 s before) */
    for (const [tag, back, o] of [['a confirm past the floor', 24000, { confirm: true }], ['an `end` ask inside the floor', 6000, { end: true }]]) {
      want(`${tag}, before his death,`, await at(async () => { await savedAt(swing - back); return ask(swing - 1000, o); }), 'confirmed', 0);
      const after = await at(async () => { await savedAt(swing - back); await ask(swing - 1000, o); const x = await ask(king.at + 100, o);
        return { ...x, has: Object.entries((await look()).stats || {}).some(([k, v]) => k.includes('rat_king') && Number(v) > 0) }; });
      want(`${tag}, his death on screen,`, after, 'paid', 1);
      if (!after.has) problems.push(`${tag}: the save after his death does not count it`);
      if (after.v.ended) problems.push(`${tag}: the save ended the hunt (${after.v.ended})`);
    }
    /* TWO PAGES ON ONE HUNT (another member's, or another tab's): both ask at his death. The first saves, the second is told of it and writes nothing. */
    for (const [tag, back, o] of [['past the floor', 24000, { confirm: true }], ['inside it', 6000, { end: true }]]) for (const second of [{ confirm: true }, { end: true }]) {
      const two = await at(async () => { await savedAt(swing - back); await ask(king.at + 100, o); const once = canon(await look()); const x = await ask(king.at + 150, second); return { x, same: canon(await look()) === once }; });
      if (two.x.n !== 0 || !two.same) problems.push(`${tag}, the second page's ask (${JSON.stringify(second)}) wrote ${two.x.n} commit(s) more, rows ${two.same ? 'the same' : 'changed'}`);
    }
    const floor = await at(async () => { await savedAt(swing - 6000); return ask(king.at + 100, { confirm: true }); });
    if (floor.v.reason !== 'below_min_span' || floor.n !== 0) problems.push(`a confirm inside the floor answered ${floor.v.outcome}/${floor.v.reason} with ${floor.n} commit(s)`);
    /* BOTH PATHS to one instant: viewed with his death saved at once, and the browser closed */
    const rest = () => run(db, M, h.from, (f) => ticksOf(90000, END)(f).filter((x) => x > king.at + 3000), onClock);
    const closed = await at(async () => { await run(db, M, h.from, ticksOf(90000, END), onClock); return look(); });
    for (const [tag, back, o] of [['past the floor', 24000, { confirm: true }], ['inside it', 6000, { end: true }]]) {
      const viewed = await at(async () => { await savedAt(swing - back); await ask(king.at + 100, o); await rest(); return look(); });
      if (canon(viewed) !== canon(closed)) problems.push(`viewed (saved ${tag}) and closed wrote other rows: ${firstDiff(canon(closed), canon(viewed))}`);
    }
    return problems;
  }),
  /* PARTY-LEAVE (1093-party-rule.sql: ONE rule a party, its leader's line "If one comes home"), through the replayed chain, BOTH
     PATHS: a party of four accounts, seat 3 (a member) says its OWN line on, which moves nothing. (a) The leader has said nothing:
     every seat reads the rest hunt on (the helper, each party section, each engine hero); a forged cascade end for seat 3 is
     refused; seat 2 leaves and the tick's 90 s windows (the browser closed) and a player's instants around the leave (viewed)
     write the SAME rows: seat 2 ends `left`, seats 0, 1 and 3 hunt on, and each of them is told how seat 2's hunt ended (its
     party view's members[].ended, both paths). (b) The leader says All come home: every seat reads it; the same leave STILL sends
     nobody home (lane/leave-one-hero: a Leave pulls out only its hero, LEAVES_ALONE): seats 0, 1 and 3 hunt on, are told, and no end
     names the leaver, the same rows on both paths. (c) Under All come home seat 2 runs out of stamina instead: seats 0, 1 and 3 end
     `party_member_left` at its boundary, each settled through it first and naming it (end_by), the same rows on both paths. Then the
     party starts again together, the leader's line as set. */
  'PARTY-LEAVE': async (db, M) => inTx(db, async () => {
    const problems = [];
    const h = await hunter(db, M, { party: [{ ...STRONG }, { ...STRONG }, { ...STRONG }, { ...STRONG }], beforeEnter: async () => {
      await asUser(db, UIDS[2]);
      const n = await one(db, 'select public.hr_character_name_set(0, $1, $2::uuid)', ['Settle Leaver', idem()]);
      if (!n || n.ok !== true) throw new Error('the leaver\'s name answered ' + JSON.stringify(n));
      /* a member says The rest hunt on for itself: the OPPOSITE of the unsaid leader's line (All come home since 1111), so a set that
         wrote every hero in the slot would turn the leader's line too (unsaid and true read the same, so a true here proved nothing) */
      await asUser(db, UIDS[3]);
      const r = await one(db, 'select public.hr_party_leave_together_set(0, false, $1::uuid)', [idem()]);
      if (!r || r.ok !== true || r.leave_together !== false) throw new Error('the member\'s own line answered ' + JSON.stringify(r));
    } });
    /* the party's rule as the server reads it for each seat (hr_party_leave_together_of), each seat's party section and the engine's heroes */
    const rules = async () => (await q(db, 'select public.hr_party_leave_together_of(ps.user_id, 0, $2::uuid) b from public.player_state ps where ps.user_id = any($1::uuid[]) and ps.slot = 0 order by array_position($1::uuid[], ps.user_id)', [UIDS, h.party])).map((r) => r.b).join();
    const shownAll = async () => { const s = []; for (const u of UIDS) s.push(await one(db, `select public.hr_state_of($1::uuid, 0)->'party'->'leave_together'`, [u])); return s.join(); };
    const exec = makeExec(db);
    const heroRules = async () => {
      const plan = await M.HS.readHuntSettle({ exec, user: UIDS[0], slot: 0, grounds: groundsOf(M), atMs: h.from + 60000 }, 'tick');
      if (plan.answer) return 'CONTROL: the read answered ' + JSON.stringify(plan.answer).slice(0, 200);
      return UIDS.map((u) => (plan.members.find((m) => m.user === u) || { hero: {} }).hero.leaveTogether).join();
    };
    /* 1111-party-home-together.sql (designer, QA pass 8): a leader who said nothing brings every seat home together */
    if (await rules() !== 'true,true,true,true') return [`the party's rule reads ${await rules()} with the leader's line unsaid, want all come home on every seat`];
    if (await heroRules() !== 'true,true,true,true') problems.push(`unsaid, the settle's heroes carry ${await heroRules()}`);
    /* the leader says The rest hunt on (its own verb): every seat reads it, a member's own line moves nothing */
    await asUser(db, UIDS[0]);
    const hold = await one(db, 'select public.hr_party_leave_together_set(0, false, $1::uuid)', [idem()]);
    await db.query("select set_config('request.jwt.claim.sub', '', true)");
    if (!hold || hold.ok !== true) return [...problems, 'the leader\'s The rest hunt on was refused: ' + JSON.stringify(hold)];
    /* LEVER-SWEEP (1130-lever-sweep.sql; Security 2026-12-04 C-2): pressed while the party hunts, the line is every seat's pick at once
       (the party sections) and the settle plays it from the seed horizon: the windows of this backlog all start before it, so they still
       play All come home (LEAVE-TOGETHER-HORIZON plays the press against a death). The rest of this arm is the rule's effect, so the
       fixture then moves the hold behind the hunt, as if the leader had said it in town before Enter. */
    if (await shownAll() !== 'false,false,false,false') problems.push(`pressed mid-hunt, the party sections read ${await shownAll()}, not the leader's pick at once`);
    if (await rules() !== 'true,true,true,true') problems.push(`pressed mid-hunt, the settle already plays ${await rules()} inside the seed horizon`);
    await db.query('update public.player_state set party_leave_together_was = null, party_leave_together_from = null where user_id = $1 and slot = 0', [UIDS[0]]);
    if (await rules() !== 'false,false,false,false') return [`the party's rule reads ${await rules()}, not the leader's The rest hunt on on every seat (a member's own line moved it?)`];
    if (await shownAll() !== 'false,false,false,false') problems.push(`the party sections read ${await shownAll()}`);
    if (await heroRules() !== 'false,false,false,false') problems.push(`the settle's heroes carry ${await heroRules()}`);
    /* the leaver presses Leave; its instant is fixed where the live horizon of an earlier settle would put it */
    await asUser(db, UIDS[2]);
    const lv = await one(db, 'select public.hr_hunt_leave(0, $1::uuid)', [idem()]);
    await db.query("select set_config('request.jwt.claim.sub', '', true)");
    if (!lv || lv.ok !== true) return [...problems, 'the leave was refused: ' + JSON.stringify(lv)];
    const LEAVE = h.from + 75000;
    const L = h.from + Math.ceil(75000 / M.C.COMBAT_BALANCE.tickMs) * M.C.COMBAT_BALANCE.tickMs;
    await db.query('update public.hunt_sessions set leave_at = to_timestamp($2::double precision / 1000) where id = $1', [h.sids[2], LEAVE]);
    /* a cascade end the party's rule does not allow is refused, and moves nothing */
    const forged = await settleTo(db, M, h.from + 120000, { tamper: (c) => {
      const row = c.members.find((x) => String(x.user) === UIDS[3]);
      if (row) row.hunt.ended = { reason: 'party_member_left', at: new Date(L).toISOString() };
    } });
    if (!forged.res || forged.res.error !== 'end_not_proven') problems.push(`a cascade end under The rest hunt on answered ${JSON.stringify(forged.res).slice(0, 200)}`);
    if (await one(db, 'select count(*)::int from public.hunt_sessions where id = any($1::uuid[]) and ended_at is not null', [h.sids]) !== 0) problems.push('the refused commit ended a hunt');
    const iso = (ms) => new Date(ms).toISOString();
    await db.query('savepoint party_leave');
    /* the settle reads the instance through a hero that hunts on (a read through an ended one answers no_hunt) */
    const go = async (cuts) => { await run(db, M, h.from, cuts, { user: UIDS[3] }); return Promise.all(h.sids.map((sid, i) => snapshot(db, sid, UIDS[i]))); };
    const viewedCuts = (from) => [from + 7001, LEAVE - 1500, LEAVE + 1500, L + 1, from + 333333, from + SPAN_MS];
    /* what each seat still hunting is told of seat 2 (its party view's members[].ended) */
    const toldOf = async () => (await Promise.all([0, 1, 3].map((i) => one(db,
      `select e->'ended' from jsonb_array_elements(public.hr_hunt_party_view($1::uuid, 0)->'members') e where (e->>'seat')::int = $2`, [UIDS[i], 2])))).map((x) => x && x.why + '@' + Date.parse(x.at));
    /* (a) THE REST HUNT ON */
    const tick = await go(ticksOf(90000, SPAN_MS));
    const toldTick = await toldOf();
    await db.query('rollback to savepoint party_leave');
    const viewed = await go(viewedCuts);
    const toldViewed = await toldOf();
    await db.query('rollback to savepoint party_leave');
    const ends = (run) => run.map((s) => (s.session.end_reason || 'open') + '@' + (s.session.ended_at || ''));
    if (tick[2].session.end_reason !== 'left' || Date.parse(tick[2].session.ended_at) !== L) return [...problems, `CONTROL: the leaver ended ${ends(tick)[2]}, not left at ${iso(L)}`];
    for (const i of [0, 1, 3]) {
      if (tick[i].session.ended_at !== null || !(tick[i].tally && tick[i].tally.kills > tick[2].tally.kills)) problems.push(`under The rest hunt on seat ${i} ended ${ends(tick)[i]} (kills ${tick[i].tally && tick[i].tally.kills})`);
    }
    for (const [path, told] of [['tick', toldTick], ['viewed', toldViewed]]) {
      if (told.join() !== Array(3).fill('left@' + L).join()) problems.push(`${path}: the seats hunting on were told ${JSON.stringify(told)} of seat 2, want left at ${iso(L)}`);
    }
    if (canon(tick) !== canon(viewed)) problems.push(`The rest hunt on: viewed and tick wrote different rows ${firstDiff(canon(tick), canon(viewed))}`);
    /* (b) ALL COME HOME, the leader's line (its own verb, in the hunt): every seat reads it */
    await asUser(db, UIDS[0]);
    await db.query('delete from public.hr_rate_counters where user_id = $1', [UIDS[0]]);
    const set = await one(db, 'select public.hr_party_leave_together_set(0, true, $1::uuid)', [idem()]);
    await db.query("select set_config('request.jwt.claim.sub', '', true)");
    if (!set || set.ok !== true) return [...problems, 'the leader\'s line was refused: ' + JSON.stringify(set)];
    /* LEVER-SWEEP (1130-lever-sweep.sql): pressed in the hunt, it is the pick at once and played from the seed horizon (above); the fixture
       moves the hold behind the hunt, so the windows below play the rule's effect */
    if (await shownAll() !== 'true,true,true,true' || await rules() !== 'false,false,false,false') {
      problems.push(`pressed mid-hunt, All come home reads ${await shownAll()} in the party sections and ${await rules()} in the settle, want the pick at once and the old line until the horizon`);
    }
    await db.query('update public.player_state set party_leave_together_was = null, party_leave_together_from = null where user_id = $1 and slot = 0', [UIDS[0]]);
    if (await rules() !== 'true,true,true,true' || await heroRules() !== 'true,true,true,true') problems.push(`after the leader's All come home the rule reads ${await rules()} / the heroes ${await heroRules()}`);
    /* A LEAVE IS ITS HERO'S ALONE UNDER EITHER LINE (lane/leave-one-hero, hunt-sessions.js LEAVES_ALONE): the same leave sends nobody home
       under All come home either; the rest hunt on, are told, and nothing names the leaver as their end, the same rows on both paths */
    await db.query('savepoint party_home');
    const home = await go(ticksOf(90000, SPAN_MS));
    const toldHome = await toldOf();
    const names = await Promise.all(h.sids.map((sid) => one(db, `select public.hr_hunt_view($1::uuid)->>'end_by'`, [sid])));
    await db.query('rollback to savepoint party_home');
    const homeViewed = await go(viewedCuts);
    if (home[2].session.end_reason !== 'left' || Date.parse(home[2].session.ended_at) !== L) return [...problems, `CONTROL: under All come home the leaver ended ${ends(home)[2]}`];
    for (const i of [0, 1, 3]) {
      if (home[i].session.ended_at !== null || !(home[i].tally && home[i].tally.kills > home[2].tally.kills)) problems.push(`under All come home seat ${i} ended ${ends(home)[i]} (kills ${home[i].tally && home[i].tally.kills}): one hero's Leave sent it home`);
    }
    if (names.some((n) => n !== null)) problems.push(`an end names the leaver: ${JSON.stringify(names)}`);
    if (toldHome.join() !== Array(3).fill('left@' + L).join()) problems.push(`under All come home the seats hunting on were told ${JSON.stringify(toldHome)} of seat 2, want left at ${iso(L)}`);
    if (canon(home) !== canon(homeViewed)) problems.push(`All come home: viewed and tick wrote different rows ${firstDiff(canon(home), canon(homeViewed))}`);
    /* the leave ended its own hunt only */
    if (await one(db, 'select count(*)::int from public.hunt_sessions where id = any($1::uuid[]) and ended_at is not null', [h.sids]) !== 1) problems.push('the leave ended other than its own hunt');
    /* (c) ALL COME HOME AT WORK, through the chain: seat 2 runs out of stamina instead (no Leave), and seats 0, 1 and 3 end
       `party_member_left` at its boundary, each settled through it first and naming it (end_by), the same rows on both paths */
    await db.query('rollback to savepoint party_home');
    await db.query('update public.hunt_sessions set leave_at = null where id = $1', [h.sids[2]]);
    await db.query('update public.player_state set stamina_ms = 75000, stamina_at = to_timestamp($2::double precision / 1000) where user_id = $1 and slot = 0', [UIDS[2], h.from]);
    await db.query('savepoint party_out');
    const out = await go(ticksOf(90000, SPAN_MS));
    const outNames = await Promise.all(h.sids.map((sid) => one(db, `select public.hr_hunt_view($1::uuid)->>'end_by'`, [sid])));
    await db.query('rollback to savepoint party_out');
    const outViewed = await go(viewedCuts);
    const S = Date.parse(out[2].session.ended_at);
    if (out[2].session.end_reason !== 'stamina') return [...problems, `CONTROL: seat 2 out of stamina ended ${ends(out)[2]}`];
    for (const i of [0, 1, 3]) {
      const s = out[i];
      if (s.session.end_reason !== 'party_member_left' || Date.parse(s.session.ended_at) !== S) problems.push(`under All come home seat ${i} ended ${ends(out)[i]}, not party_member_left at seat 2's ${iso(S)}`);
      /* settled first: its session is settled through the end, and its kills of the stretch are folded */
      else if (Date.parse(s.session.settled_to) !== S + 1 || !(s.tally && s.tally.kills > 0)) problems.push(`seat ${i} was not settled through its end (settled_to ${s.session.settled_to}, kills ${s.tally && s.tally.kills})`);
      if (outNames[i] !== 'Settle Leaver') problems.push(`seat ${i}'s end names ${JSON.stringify(outNames[i])}, not the seat out of stamina`);
    }
    if (outNames[2] !== null) problems.push(`the end of the seat out of stamina names ${JSON.stringify(outNames[2])}`);
    if (canon(out) !== canon(outViewed)) problems.push(`All come home on stamina: viewed and tick wrote different rows ${firstDiff(canon(out), canon(outViewed))}`);
    if (await one(db, 'select count(*)::int from public.hunt_sessions where id = any($1::uuid[]) and ended_at is not null', [h.sids]) !== 4) problems.push('the stamina end ended other than four hunts');
    /* the transition: the party stays and starts again together, the leader's line as set */
    if (await one(db, 'select count(*)::int from public.hunt_party_members where party_id = $1', [h.party]) !== 4) problems.push('the party did not stay together');
    for (let i = 0; i < 4; i++) {
      await db.query("update public.player_state set active_kind = 'idle', active_id = null where user_id = $1 and slot = 0", [UIDS[i]]);
      /* its leftovers went to Storage (1970); this Enter packs from the bag, so it holds the pack again */
      for (const l of STRONG.bag) await db.query('insert into public.player_inventory as p (user_id, slot, item_id, qty) values ($1, 0, $2, $3) on conflict (user_id, slot, item_id) do update set qty = greatest(p.qty, excluded.qty)', [UIDS[i], l.item, l.qty]);
      await asUser(db, UIDS[i]);
      const e = await one(db, `select public.hr_hunt_enter(0, 'mill_cellar', $1::jsonb, 0, null, $2::uuid)`, [JSON.stringify(STRONG.bag), idem()]);
      if (!e || e.ok !== true) problems.push(`seat ${i} could not start again: ${JSON.stringify(e).slice(0, 160)}`);
    }
    await db.query("select set_config('request.jwt.claim.sub', '', true)");
    const [again] = await exec('select public.hr_hunt_instance_read($1::uuid, 0) as r', [UIDS[0]]);
    const read = again && again.r && Array.isArray(again.r.members) ? again.r.members : [];
    const againRules = UIDS.map((u) => String((read.find((m) => m.user === u) || {}).leave_together)).join();
    if (await rules() !== 'true,true,true,true' || againRules !== 'true,true,true,true') problems.push(`after starting again the rule reads ${await rules()} / the heroes ${againRules}`);
    return problems;
  }),
  /* PARTY-LEAVE-DIED: a death through the replayed chain, BOTH PATHS: the doomed seat 0 (the leader) dies. (a) Its line unsaid,
     the rest hunt on: seats 1 and 2 hunt past the death, each told seat 0 died. (b) Its line All come home: seats 1 and 2 end
     `party_member_died` at the same boundary, settled through it, naming the fallen leader. Viewed and tick write the same rows. */
  'PARTY-LEAVE-DIED': async (db, M) => inTx(db, async () => {
    const problems = [];
    const STOUT = { ...STRONG, level: 60 };
    const FRAIL = { minutesAgo: 25, inv: {}, bag: [], gold: 0, hp: 5, options: { on_empty: 'end' } };
    /* every seat swings the practice club (Melee DPS): no tank holds the pack away from the frail hero */
    const h = await hunter(db, M, { deadly: true, party: [{ ...FRAIL, keepKit: true }, { ...STOUT, keepKit: true }, { ...STOUT, keepKit: true }], beforeEnter: async () => {
      for (const u of UIDS.slice(0, 3)) await admin(db, u, { equip: { weapon: 'practice_club', shield: null } });
      /* (a) needs The rest hunt on said: unsaid, a party comes home together (1111-party-home-together.sql) */
      await db.query('update public.player_state set party_leave_together = false where user_id = $1 and slot = 0', [UIDS[0]]);
    } });
    const SPAN = 10 * 60000;
    const go = async (cuts) => { await run(db, M, h.from, cuts, { user: UIDS[2] }); return Promise.all(h.sids.map((sid, i) => snapshot(db, sid, UIDS[i]))); };
    await db.query('savepoint party_died');
    /* (a) THE REST HUNT ON */
    const tick = await go(ticksOf(90000, SPAN));
    const told = await Promise.all([1, 2].map((i) => one(db,
      `select e->'ended'->>'why' from jsonb_array_elements(public.hr_hunt_party_view($1::uuid, 0)->'members') e where (e->>'seat')::int = 0`, [UIDS[i]])));
    await db.query('rollback to savepoint party_died');
    const deathAt = Date.parse(((tick[0].events || []).find((e) => e[0] === 'death') || [])[1]);
    if (tick[0].session.end_reason !== 'died' || !Number.isFinite(deathAt)) return [`CONTROL: the doomed seat ended ${tick[0].session.end_reason}`];
    const D = tick[0].session.ended_at;
    const viewedCuts = (from) => [from + 7001, deathAt - 1500, deathAt + 1500, from + SPAN].filter((t) => t > from);
    const viewed = await go(viewedCuts);
    await db.query('rollback to savepoint party_died');
    for (const i of [1, 2]) if (tick[i].session.ended_at === D) problems.push(`under The rest hunt on seat ${i} went home with the death (${tick[i].session.end_reason})`);
    if (told.join() !== 'died,died') problems.push(`the seats hunting on were told ${JSON.stringify(told)} of the fallen seat 0, want died`);
    if ((tick[1].deaths || []).length || (tick[2].deaths || []).length) problems.push('a survivor paid for a death it did not have');
    if (canon(tick) !== canon(viewed)) problems.push(`The rest hunt on: viewed and tick wrote different rows ${firstDiff(canon(tick), canon(viewed))}`);
    /* (b) ALL COME HOME, said by the fallen leader, and (c) UNSAID, the default (1111-party-home-together.sql: an open party's unsaid line
       reads All come home; the Coordinator's v0.3.1 audit: one Bold death while away sent the four home). A death sends only that hero
       home under either (lane/bag-full-party, hunt-sessions.js ENDS_ALONE; 12-targets 2.4): seats 1 and 2 hunt on past D, pay for no
       death and are told it died, the browser closed and the hunt viewed writing the same rows. */
    for (const [line, said] of [['All come home', true], ['unsaid (All come home by default)', null]]) {
      await db.query('update public.player_state set party_leave_together = $2 where user_id = $1 and slot = 0', [UIDS[0], said]);
      const rule = (await q(db, 'select public.hr_party_leave_together_of(ps.user_id, 0, $2::uuid) b from public.player_state ps where ps.user_id = any($1::uuid[]) and ps.slot = 0', [UIDS.slice(0, 3), h.party])).map((r) => r.b);
      if (!rule.every((b) => b === true)) { problems.push(`${line}: CONTROL: the party's rule reads ${rule.join()}`); continue; }
      await db.query('savepoint party_died_home');
      const home = await go(ticksOf(90000, SPAN));
      const toldHome = await Promise.all([1, 2].map((i) => one(db,
        `select e->'ended'->>'why' from jsonb_array_elements(public.hr_hunt_party_view($1::uuid, 0)->'members') e where (e->>'seat')::int = 0`, [UIDS[i]])));
      await db.query('rollback to savepoint party_died_home');
      const homeViewed = await go(viewedCuts);
      await db.query('rollback to savepoint party_died_home');
      if (home[0].session.end_reason !== 'died' || home[0].session.ended_at !== D) { problems.push(`${line}: CONTROL: the doomed seat ended ${home[0].session.end_reason} at ${home[0].session.ended_at}`); continue; }
      for (const i of [1, 2]) {
        if (home[i].session.ended_at === D || home[i].session.end_reason === 'party_member_died') problems.push(`${line}: seat ${i} went home with the death (${home[i].session.end_reason} at ${home[i].session.ended_at})`);
        else if (!(home[i].tally && home[i].tally.kills > home[0].tally.kills)) problems.push(`${line}: seat ${i} stopped killing with the death (kills ${home[i].tally && home[i].tally.kills})`);
      }
      if (toldHome.join() !== 'died,died') problems.push(`${line}: the seats hunting on were told ${JSON.stringify(toldHome)} of the fallen seat 0, want died`);
      if ((home[1].deaths || []).length || (home[2].deaths || []).length) problems.push(`${line}: a survivor paid for a death it did not have`);
      if (canon(home) !== canon(homeViewed)) problems.push(`${line}: viewed and tick wrote different rows ${firstDiff(canon(home), canon(homeViewed))}`);
    }
    return problems;
  }),
  /* PARTY-FALL (1913-party-fall-together.sql) through the replayed chain, BOTH PATHS writing the same rows: the leader said Everyone Returns for a
     death or a full bag, and its first line keeps the others hunting. (a) the leader dies: seats 1 and 2 end `party_member_died` with it, and each
     ended hunt names it with why; (b) seat 2's bag fills: seats 0 and 1 end `party_member_left` with it; (c) unsaid: they hunt on, and the seat that
     hunted longest still names the first to go. */
  'PARTY-FALL': async (db, M) => inTx(db, async () => {
    const problems = [], SPAN = 10 * 60000, STOUT = { ...STRONG, level: 60 };
    const said = (on) => db.query('update public.player_state set party_fall_together = $2, party_leave_together = false where user_id = $1 and slot = 0', [UIDS[0], on]);
    const viewedCuts = (from) => [from + 7001, from + 33333, from + 99999, from + 250001, from + 487000, from + SPAN];
    const namesOf = async (sid) => { const v = await one(db, "select public.hr_hunt_view($1::uuid)->'party_ends'", [sid]); return (v || []).map((e) => e.why).join(); };
    const play = async (h, at) => {
      const go = async (cuts) => { await run(db, M, h.from, cuts, { user: UIDS[2] }); const rows = await Promise.all(h.sids.map((sid, i) => snapshot(db, sid, UIDS[i]))); const names = []; for (const sid of h.sids) names.push(await namesOf(sid)); return { rows, names }; };
      await db.query('savepoint party_fall');
      const tick = await go(ticksOf(90000, SPAN)); await db.query('rollback to savepoint party_fall');
      const viewed = await go(viewedCuts); await db.query('rollback to savepoint party_fall');
      if (canon(tick) !== canon(viewed)) problems.push(`${at}: viewed and tick wrote different rows ${firstDiff(canon(tick), canon(viewed))}`);
      return { ...tick, ends: tick.rows.map((r) => r.session.end_reason || 'open').join(), together: new Set(tick.rows.map((r) => r.session.ended_at)).size === 1 };
    };
    await db.query('savepoint fall_party');
    const h = await hunter(db, M, { deadly: true, party: [{ minutesAgo: 25, inv: {}, bag: [], gold: 0, hp: 5, options: { on_empty: 'end' }, keepKit: true }, { ...STOUT, keepKit: true }, { ...STOUT, keepKit: true }], beforeEnter: async () => {
      for (const u of UIDS.slice(0, 3)) await admin(db, u, { equip: { weapon: 'practice_club', shield: null } });
      await said(true);
    } });
    const a = await play(h, 'a death');
    if (a.ends !== 'died,party_member_died,party_member_died' || !a.together) problems.push(`a death under Everyone Returns ended ${a.ends} (${a.together ? 'at once' : 'apart'})`);
    if (!/died/.test(a.names[1]) || !/died/.test(a.names[2])) problems.push(`the ended hunts name ${JSON.stringify(a.names)}, want the death on seats 1 and 2`);
    await said(null);
    const c = await play(h, 'unsaid');
    if (!c.ends.startsWith('died,') || c.ends.includes('party_member')) problems.push(`with nothing said a death ended ${c.ends}`);
    await db.query('rollback to savepoint fall_party');
    const b = await hunter(db, M, { party: [{ ...STRONG }, { ...STRONG }, { ...STRONG }], beforeEnter: () => said(true) });
    const cap = Number(await one(db, 'select bank_cap from public.player_state where user_id = $1 and slot = 0', [UIDS[2]])), drops = ['rat', 'wolf'].flatMap((k) => M.MONSTERS[k].drops.map((x) => x.id));
    const lines = (await q(db, 'select item_id from public.hunt_bag where session_id = $1 and qty_left > 0', [b.sids[2]])).map((x) => x.item_id);
    await db.query('delete from public.player_inventory where user_id = $1 and slot = 0', [UIDS[2]]);
    await db.query(`insert into public.player_inventory (user_id, slot, item_id, qty) select $1, 0, i.item_id, 1 from public.hr_items i where not (i.item_id = any ($2::text[])) order by i.item_id limit $3`, [UIDS[2], [...drops, ...lines], cap - 1 - lines.length]);
    await storageWith(db, UIDS[2], 0, drops);   // Storage full too (2580)
    const f = await play(b, 'a full bag');
    if (f.ends !== 'party_member_left,party_member_left,bag_full' || !f.together) problems.push(`a full bag under Everyone Returns ended ${f.ends} (${f.together ? 'at once' : 'apart'})`);
    if (!/bag_full/.test(f.names[0])) problems.push(`seat 0's ended hunt names ${JSON.stringify(f.names[0])}, want the full bag`);
    return problems;
  }),
  /* PARTY-TOTALS (2127-party-totals.sql), BOTH PATHS: while a hero hunts its party's figures are the party's, live, and its page has the room's clock.
     Seat 0's stamina runs out, seats 1 and 2 hunt on: its ended hunt's `party` is what had come to it by its end (its own hunt, the first to end) and stands to the
     byte while they earn more, its page keeps the room's id and kind, and the running hunts still count all three. Then seat 0 leaves the party by the
     real verb, another hero joins and takes the free seat: the ended hunt's report still names seat 0 by who held it. */
  'PARTY-TOTALS': async (db, M) => inTx(db, async () => {
    const problems = [], GROUND = 'meadowbrook_thicket', LINE = 8 * 60000;
    const say = (v, what) => { if (!v || v.ok !== true) throw new Error(`${what} answered ${JSON.stringify(v).slice(0, 300)}`); return v; };
    const verb = async (uid, sql, args) => { await asUser(db, uid); try { return await one(db, sql, args); } finally { await asUser(db, ''); } };
    const party = (h, i) => one(db, "select public.hr_hunt_analyzer_of($1::uuid, 0, $2::uuid)->'party'", [UIDS[i], h.sids[i]]);
    const room = (i) => one(db, "select public.hr_hunt_section_view($1::uuid, 0)->'instance'", [UIDS[i]]);
    const own = async (h, i) => (await q(db, 'select t.kills::int kills, (t.coins + t.cover_gold)::int coins, s.ended_at is null as open from public.hunt_session_tally t join public.hunt_sessions s on s.id = t.session_id where t.session_id = $1', [h.sids[i]]))[0];
    const sum = (rows) => rows.reduce((a, r) => ({ kills: a.kills + r.kills, coins: a.coins + r.coins }), { kills: 0, coins: 0 });
    const is = (p, rows) => p && p.heroes === rows.length && p.kills === sum(rows).kills && p.coins === sum(rows).coins;
    const h = await hunter(db, M, { realGround: true, hunt: GROUND, stamina: 200000, party: [{ ...STRONG }, { ...STRONG }, { ...STRONG }],
      beforeEnter: () => db.query('update public.player_state set party_leave_together = false where user_id = $1 and slot = 0', [UIDS[0]]) });
    const all = async () => [await own(h, 0), await own(h, 1), await own(h, 2)];
    const before = await party(h, 0), clock = await room(0);
    if (!is(before, await all())) problems.push(`while it hunts, seat 0's party reads ${JSON.stringify(before)}, want all three`);
    if (!clock || !clock.settled_to || clock.world_swing == null) problems.push(`while it hunts, seat 0's room reads ${JSON.stringify(clock)}, want its clock`);
    for (const [at, cuts] of [['closed', ticksOf(90000, LINE)], ['viewed', (f) => [f + 7001, f + 33333, f + 99999, f + 250001, f + LINE]]]) {
      await db.query('savepoint party_totals');
      let k = 0; const line = cuts(h.from);
      for (; k < line.length && (await own(h, 0)).open; k++) await settleTo(db, M, line[k], { user: UIDS[2] });
      const first = await party(h, 0), mates = await all();
      if (mates[0].open || !mates[1].open || !mates[2].open) { problems.push(`${at}: CONTROL: seat 0 alone was to end (${mates.map((r) => r.open).join()})`); await db.query('rollback to savepoint party_totals'); continue; }
      for (; k < line.length; k++) await settleTo(db, M, line[k], { user: UIDS[2] });
      const later = await party(h, 0), rows = await all(), page = await room(0);
      if (rows[1].kills + rows[2].kills <= mates[1].kills + mates[2].kills) problems.push(`${at}: CONTROL: seats 1 and 2 earned nothing more (${JSON.stringify(rows)})`);
      if (!is(first, [mates[0]])) problems.push(`${at}: at its end seat 0's hunt counts ${JSON.stringify(first)}, want its own ${JSON.stringify(mates[0])}`);
      if (canon(later) !== canon(first)) problems.push(`${at}: the party hunted on and seat 0's ended hunt moved: ${firstDiff(canon(first), canon(later))}`);
      if (!page || Object.keys(page).sort().join() !== 'id,kind') problems.push(`${at}: seat 0's ended hunt has the room ${JSON.stringify(page)}, want its id and kind`);
      const live = await party(h, 1);
      if (rows[1].open && !is(live, rows)) problems.push(`${at}: seat 1 hunts on and its party reads ${JSON.stringify(live)}, want all three`);
      await db.query('rollback to savepoint party_totals');
    }
    /* the seat, taken by another hero */
    await run(db, M, h.from, ticksOf(90000, 25 * 60000), { user: UIDS[2] });
    say(await verb(UIDS[0], 'select public.hr_character_name_set(0, $1, $2::uuid)', ['Settle First', idem()]), 'the name of seat 0');
    await character(db, M, UIDS[3], STRONG);
    say(await verb(UIDS[3], 'select public.hr_character_name_set(0, $1, $2::uuid)', ['Settle Fourth', idem()]), 'the name of the hero to come');
    say(await verb(UIDS[0], 'select public.hr_hunt_party_leave(0, $1::uuid)', [idem()]), 'leaving the party');
    const lead = await one(db, 'select user_id from public.hunt_party_members where party_id = $1::uuid order by seat limit 1', [h.party]);
    say(await verb(lead, 'select public.hr_hunt_party_invite_player(0, $1::uuid, 0, $2::uuid)', [UIDS[3], idem()]), 'the invitation');
    const id = await one(db, 'select id from public.hunt_party_invites where to_user = $1::uuid and to_slot = 0 and party_id = $2::uuid', [UIDS[3], h.party]);
    say(await verb(UIDS[3], 'select public.hr_hunt_party_accept(0, $1::uuid, $2::uuid)', [id, idem()]), 'accepting');
    say(await verb(UIDS[3], "select public.hr_hunt_enter(0, $2, '[]'::jsonb, 0, null, $1::uuid)", [idem(), GROUND]), 'entering');
    const seat = await one(db, 'select seat from public.hunt_sessions where instance_id = $1::uuid and user_id = $2::uuid and slot = 0', [h.inst, UIDS[3]]);
    if (seat !== 0) problems.push(`CONTROL: the hero to come was to take seat 0, it has ${JSON.stringify(seat)}`);
    const names = await one(db, "select public.hr_hunt_view($1::uuid)->'tally'->'report'->'seats'", [h.sids[0]]);
    if (!names || names['0'] !== 'Settle First') problems.push(`the ended hunt's report names seat 0 ${JSON.stringify(names)}, want Settle First`);
    return problems;
  }),
  /* LEAVE-TOGETHER-HORIZON (1130-lever-sweep.sql; Security 2026-12-04 C-2 and E-2): "ALL COME HOME" PRESSED INSIDE THE SEEDS SHOWN
     PLAYS FROM THE SEED HORIZON. Three heroes on The rest hunt on; the leader's (seat 0) stamina runs out at D (a death sends only that
     hero home under either line since lane/bag-full-party, ENDS_ALONE, so the leader's own automatic end is the one All come home answers).
     The leader presses All come home through the real verb 2 s before D (and, the second door, the company card's line does): seats 1 and
     2 still hunt on past D, as the line the seeds were shown under said, with the browser closed and the hunt viewed. The press is the party
     view's pick at once and is held to the horizon (party_leave_together_from). CONTROL: the line set before the hunt (no hold) sends them
     home at D. Before the fix the press played from the window's start and sent them home at D. */
  'LEAVE-TOGETHER-HORIZON': async (db, M) => inTx(db, async () => {
    const problems = [];
    const STOUT = { ...STRONG, level: 60 };
    /* the leader's pool: 4 min 30 s (hunter's `stamina`: seat 0's, from the hunt's start) */
    const h = await hunter(db, M, { stamina: 270000, party: [{ ...STOUT, keepKit: true }, { ...STOUT, keepKit: true }, { ...STOUT, keepKit: true }], beforeEnter: async () => {
      for (const u of UIDS.slice(0, 3)) await admin(db, u, { equip: { weapon: 'practice_club', shield: null } });
      await db.query('update public.player_state set party_leave_together = false where user_id = $1 and slot = 0', [UIDS[0]]);
    } });
    const SPAN = 10 * 60000;
    const pinNow = (ms) => db.query(`select set_config('hr.test_now', $1, true)`, [new Date(ms).toISOString()]);
    const onClock = { user: UIDS[2], clock: pinNow };
    const ends = async () => Promise.all(h.sids.map(async (sid) => (await q(db, 'select ended_at, end_reason from public.hunt_sessions where id = $1', [sid]))[0]));
    /* D: the instant the leader's own end (its stamina) closed its hunt */
    const deathAt = async () => { const v = await one(db, `select floor(extract(epoch from ended_at) * 1000)::bigint from public.hunt_sessions where id = $1 and end_reason = 'stamina'`, [h.sids[0]]); return v == null ? null : Number(v); };
    const PRESS = {
      verb: () => one(db, 'select public.hr_party_leave_together_set(0, true, $1::uuid)', [idem()]),
      company: () => one(db, `select public.hr_company_line_set('if_one_falls', 'all_home', $1::uuid)`, [idem()]),
    };
    /* the control: where the doomed leader dies (the tick's 90 s windows) */
    await db.query('savepoint lt_horizon');
    await run(db, M, h.from, ticksOf(90000, SPAN), onClock);
    const D = await deathAt();
    await db.query('rollback to savepoint lt_horizon');
    if (D === null) return ['CONTROL: the leader\'s stamina did not end its hunt'];
    const DOORS = {
      closed: (a, b) => { const o = []; for (let t = a + 2000; t < b; t += 2000) o.push(t); o.push(b); return o; },
      viewed: (a, b) => { const o = []; for (let t = a + 15731; t < b; t += 15731) o.push(t); o.push(b); return o; },
    };
    for (const [door, cuts] of Object.entries(DOORS)) {
      for (const [how, press] of Object.entries(PRESS)) {
        await db.query('savepoint lt_horizon');
        try {
          const before = Math.max(h.from + 2000, D - 12000);
          await run(db, M, h.from, () => cuts(h.from, before).filter((t) => t <= before), onClock);
          await pinNow(D - 2000);
          await db.query("delete from public.hr_rate_counters");
          await asUser(db, UIDS[0]);
          let r;
          try { r = await press(); } finally { await db.query(`select set_config('request.jwt.claim.sub', '', true)`); }
          if (!r || r.ok !== true) { problems.push(`${door}/${how}: the press answered ${JSON.stringify(r).slice(0, 200)}`); continue; }
          const pick = await one(db, `select public.hr_hunt_party_view($1::uuid, 0)->>'leave_together'`, [UIDS[1]]);
          if (pick !== 'true') problems.push(`${door}/${how}: the party view does not show the leader's pick at once (${pick})`);
          const from = await one(db, 'select floor(extract(epoch from party_leave_together_from) * 1000)::bigint from public.player_state where user_id = $1 and slot = 0', [UIDS[0]]);
          if (!(Number(from) >= D - 2000 + 32000)) problems.push(`${door}/${how}: the press is held only to ${from && new Date(Number(from)).toISOString()}, inside the seeds shown`);
          await run(db, M, h.from, () => cuts(before, Math.min(D + 60000, h.from + SPAN)).filter((t) => t > before), onClock);
          const e = await ends();
          if (await deathAt() !== D || e[0].end_reason !== 'stamina') problems.push(`${door}/${how}: CONTROL: the leader ended ${e[0].end_reason}, not stamina at D`);
          for (const i of [1, 2]) {
            if (e[i].end_reason === 'party_member_left') {
              problems.push(`${door}/${how}: All come home pressed 2 s before the leader's end sent seat ${i} home with it (${e[i].end_reason} at ${e[i].ended_at})`);
            }
          }
        } finally { await db.query('rollback to savepoint lt_horizon'); }
      }
    }
    /* CONTROL: the line set before the hunt plays at once: the seats go home at D */
    await db.query("update public.player_state set party_leave_together = true where user_id = $1 and slot = 0", [UIDS[0]]);
    await run(db, M, h.from, ticksOf(90000, SPAN), onClock);
    const e = await ends();
    for (const i of [1, 2]) if (e[i].end_reason !== 'party_member_left') problems.push(`CONTROL: under All come home set before the hunt seat ${i} ended ${e[i].end_reason}`);
    return problems;
  }),
  /* PARTY-ROSTER (KNOWN-F1, found by tests/settle-properties.mjs 2026-11-18), through the replayed chain, BOTH PATHS: a Mage
     (seat 0, her own box unticked) and a tank, both on settings they never set; the tank leaves and the Mage hunts on alone. A
     setting left unset is the role's default for the party STANDING in the world (roles.js settingsOf), so the Mage, who
     follows into the fight beside a Melee hero, kites from the boundary her tank's hunt ends (a party with no Melee kites):
     the tick's 90 s windows and a player's instants, one 1 ms past the end, write the same rows. Before the fix the read handed
     the engine the party IT saw, so she switched at whichever settle came after the end. */
  'PARTY-ROSTER': async (db, M) => inTx(db, async () => {
    const problems = [];
    const h = await hunter(db, M, { party: [{ ...STRONG, keepKit: true }, { ...STRONG }], beforeEnter: async () => {
      await admin(db, UIDS[0], { equip: { weapon: 'practice_wand', shield: 'practice_spellbook' } });
      await asUser(db, UIDS[0]);
      const r = await one(db, 'select public.hr_party_leave_together_set(0, false, $1::uuid)', [idem()]);
      if (!r || r.ok !== true) throw new Error('the untick answered ' + JSON.stringify(r));
    } });
    /* the tank leaves on his third swing: under the defect the tick's first window kept him in the Mage's party to its
       end, 84 s on, while a player's instant just past the end dropped him at once (a 12 s gap read the same rows) */
    const tick = M.C.COMBAT_BALANCE.tickMs;
    const LEAVE = h.from + 5000;
    const L = h.from + Math.ceil(5000 / tick) * tick;
    await asUser(db, UIDS[1]);
    const lv = await one(db, 'select public.hr_hunt_leave(0, $1::uuid)', [idem()]);
    await db.query("select set_config('request.jwt.claim.sub', '', true)");
    if (!lv || lv.ok !== true) return ['CONTROL: the tank\'s leave was refused: ' + JSON.stringify(lv)];
    await db.query('update public.hunt_sessions set leave_at = to_timestamp($2::double precision / 1000) where id = $1', [h.sids[1], LEAVE]);
    /* the Mage's unit as the stored world holds it after the last settle */
    const mage = async () => {
      const text = await one(db, 'select world::text from public.hunt_instances where id = $1', [h.inst]);
      const u = text ? M.WS.decodeStored(JSON.parse(text)).units.find((x) => x.side === 'hero' && x.role === 'mage') : null;
      return u ? { chase: u.chase, tmode: u.tmode } : null;
    };
    const SPAN = 10 * 60000;
    const seen = {};
    const go = async (cuts) => {
      for (const t of cuts(h.from)) {
        const r = await settleTo(db, M, t, { user: UIDS[0] });
        if (r.skipped === 'no_hunt') break;
        if (t === LEAVE - 1500) seen.before = await mage();
      }
      return Promise.all(h.sids.map((sid, i) => snapshot(db, sid, UIDS[i])));
    };
    await db.query('savepoint party_roster');
    const closed = await go(ticksOf(90000, SPAN));
    seen.after = await mage();
    await db.query('rollback to savepoint party_roster');
    const viewed = await go((from) => [LEAVE - 1500, L + 1, L + 2001, from + 33333, from + 200001, from + SPAN]);
    if (closed[1].session.end_reason !== 'left' || Date.parse(closed[1].session.ended_at) !== L) return [`CONTROL: the tank ended ${closed[1].session.end_reason} at ${closed[1].session.ended_at}, not left at ${new Date(L).toISOString()}`];
    if (closed[0].session.ended_at !== null || !(closed[0].tally && closed[0].tally.kills > 0)) return [`CONTROL: the Mage ended ${closed[0].session.end_reason} (kills ${closed[0].tally && closed[0].tally.kills})`];
    if (!seen.before || seen.before.chase !== true || seen.before.tmode !== 'follow') problems.push(`beside her tank the Mage plays ${JSON.stringify(seen.before)}, not her party default (chase on, follow)`);
    if (!seen.after || seen.after.chase !== false || seen.after.tmode !== M.RS.DEFAULT_TARGET_MODE) problems.push(`alone the Mage plays ${JSON.stringify(seen.after)}, not a lone hero's default (kiting, ${M.RS.DEFAULT_TARGET_MODE})`);
    if (canon(closed) !== canon(viewed)) problems.push(`viewed and tick wrote different rows ${firstDiff(canon(closed), canon(viewed))}`);
    return problems;
  }),
  /* PARTY-LEAVE-IDEM: a SECOND apply of 2026-12-18-party-leave-together.sql on the replayed chain (its §0 accepts its
     own post-images, its §3 splices skip, its §4 runs again) is byte-identical: every body it writes, the column,
     the grants and the client baseline row. Rolled back. */
  /* PARTY-LEAVE-KICK (Coordinator ruling 2026-10-23: a kick sends nobody home), through the replayed chain, BOTH PATHS:
     a party of three whose leader says All come home (1093-party-rule.sql); the leader removes the hunting seat 2
     (hr_hunt_party_kick). The read flags only seat 2 kicked; the tick's windows and a player's instants write the same
     rows: seat 2 runs out of stamina before its leave lands and ends `stamina`, the leader and seat 1 hunt on. */
  'PARTY-LEAVE-KICK': async (db, M) => inTx(db, async () => {
    const problems = [];
    const h = await hunter(db, M, { party: [{ ...STRONG }, { ...STRONG }, { ...STRONG }] });
    const seat2 = await one(db, 'select seat from public.hunt_party_members where party_id = $1 and user_id = $2 and slot = 0', [h.party, UIDS[2]]);
    await asUser(db, UIDS[0]);
    await db.query('delete from public.hr_rate_counters');
    const home = await one(db, 'select public.hr_party_leave_together_set(0, true, $1::uuid)', [idem()]);
    if (!home || home.ok !== true) return [`CONTROL: the leader's All come home answered ${JSON.stringify(home)}`];
    const k = await one(db, 'select public.hr_hunt_party_kick(0, $1, $2::uuid)', [seat2, idem()]);
    await db.query("select set_config('request.jwt.claim.sub', '', true)");
    if (!k || k.ok !== true || k.leaving !== true) return [`CONTROL: the kick answered ${JSON.stringify(k)}`];
    const [rd] = await makeExec(db)('select public.hr_hunt_instance_read($1::uuid, 0) as r', [UIDS[0]]);
    const flags = UIDS.slice(0, 3).map((u) => String(((rd && rd.r && rd.r.members) || []).find((m) => m.user === u)?.kicked)).join();
    if (flags !== 'false,false,true') problems.push(`the read flags kicked ${flags}, want false,false,true`);
    const LEAVE = h.from + 75000;
    await db.query('update public.hunt_sessions set leave_at = to_timestamp($2::double precision / 1000) where id = $1', [h.sids[2], LEAVE]);
    /* ITS OWN END BEFORE ITS LEAVE LANDS: a Leave sends nobody home under any rule (lane/leave-one-hero, LEAVES_ALONE), so the kick's own
       rule is proven on the end it can still move: the removed seat runs out of stamina 60 s in, before its leave */
    await db.query(`update public.player_state set stamina_ms = 60000, stamina_at = to_timestamp($2::double precision / 1000) where user_id = $1 and slot = 0`, [UIDS[2], h.from]);
    await db.query('savepoint party_kick');
    const go = async (cuts) => { await run(db, M, h.from, cuts, { user: UIDS[0] }); return Promise.all(h.sids.map((sid, i) => snapshot(db, sid, UIDS[i]))); };
    const tick = await go(ticksOf(90000, 6 * 60000));
    await db.query('rollback to savepoint party_kick');
    const viewed = await go((from) => [from + 7001, LEAVE - 1500, LEAVE + 1500, from + 6 * 60000]);
    const ends = tick.map((s) => (s.session.end_reason || 'open'));
    if (ends.join() !== 'open,open,stamina') problems.push(`after the kick the ends are ${ends.join()}, want open,open,stamina (a removed seat's own end sends nobody home)`);
    if (canon(tick) !== canon(viewed)) problems.push(`viewed and tick wrote different rows ${firstDiff(canon(tick), canon(viewed))}`);
    return problems;
  }),
  /* A LEAVE LANDS IN ABOUT 5 S AND TAKES ONLY ITS HERO (leaveArm, below): the hunt viewed, and the browser closed. */
  'LEAVE-VIEWED': async (db, M) => leaveArm(db, M, 'viewed'),
  'LEAVE-CLOSED': async (db, M) => leaveArm(db, M, 'closed'),
  /* Judged AS OF the file (tests/schema-replay.mjs REPLAY SCOPE): a later file splices one of its bodies under its own pin
     (2027-01-25-town-defaults.sql, hr_hunt_party_view), so on the whole chain this file's §0 rightly refuses a second
     apply ("another file moved it"); the property under test is this file's own idempotency. So the arm boots the chain
     TO this file, and carries over from the whole chain every body no LATER file authors (a DB mutant planted there
     rides with it). */
  /* AS_OF_PLANT: a DB mutant `asOf` is planted on the arm's own chain: no later file left a spliced body to carry it. */
  'PARTY-LEAVE-IDEM': async (main) => {
    const FILE = '2026-12-18-party-leave-together.sql';
    const SIGS = ['public.hr_hunt_party_view(uuid,integer)', 'public.hr_hunt_instance_read(uuid,integer)',
      'public.hr_hunt_settle_session(uuid,integer,uuid,jsonb)', 'public.hr_hunt_view(uuid)', 'public.hr_party_leave_together_set(integer,boolean,uuid)'];
    const order = loadApplyOrder(ROOT).order;
    const later = order.slice(order.indexOf(FILE) + 1).map((f) => readFileSync(join(ROOT, 'supabase', 'migrations', f), 'utf8'));
    const authoredLater = (sig) => {
      const fn = sig.slice('public.'.length, sig.indexOf('('));
      const re = new RegExp('create\\s+or\\s+replace\\s+function\\s+(?:public\\.)?' + fn + '\\s*\\(|pg_get_functiondef\\(\\s*\'(?:public\\.)?' + fn + '\\(', 'i');
      return later.some((t) => re.test(t));
    };
    const { bootReplay } = await import('./schema-replay.mjs');
    const { db } = await bootReplay({ upTo: FILE });
    try {
      return await inTx(db, async () => {
        for (const sig of SIGS) {
          if (authoredLater(sig)) continue;
          await db.exec(String(await one(main, 'select pg_get_functiondef($1::regprocedure)', [sig])));
        }
        if (AS_OF_PLANT) {
          const d = String(await one(db, 'select pg_get_functiondef($1::regprocedure)', [AS_OF_PLANT.fn])).split(String.fromCharCode(13)).join('');
          if (d.split(AS_OF_PLANT.find).length !== 2) { AS_OF_PLANT.missed = true; return ['HARNESS: the plant\'s anchor is not in the body as of the file']; }
          await db.exec(d.replace(AS_OF_PLANT.find, () => AS_OF_PLANT.replace));
        }
        const shape = async () => JSON.stringify({
          bodies: await Promise.all(SIGS.map((s) => one(db, `select md5(replace(prosrc, chr(13), '')) || ':' || coalesce(array_to_string(proacl, ','), '') from pg_proc where oid = $1::regprocedure`, [s]))),
          column: await q(db, `select data_type, is_nullable, column_default from information_schema.columns where table_schema = 'public' and table_name = 'player_state' and column_name = 'party_leave_together'`),
          baseline: await q(db, `select proname, identity_args, grantee, note, approved_at from public.hr_client_rpc_baseline where proname = 'hr_party_leave_together_set'`),
        });
        const before = await shape();
        if (!before.includes('"is_nullable":"NO"') || !before.includes('true')) return [`CONTROL: the replayed chain carries no box: ${before.slice(0, 200)}`];
        const sql = readFileSync(join(ROOT, 'supabase', 'migrations', FILE), 'utf8').replace(/\r\n/g, '\n');
        try { await db.exec(sql); } catch (e) { return [`the second apply RAISED: ${String(e.message).split('\n')[0]}`]; }
        const after = await shape();
        return after === before ? [] : [`the second apply moved ${firstDiff(before, after)}`];
      });
    } finally { await db.close?.(); }
  },
  /* HOLD-SEAT (Tyler 2026-10-22, the party's "One tank holds"; lane/b-tank-choice). hr_hunt_instance_read carries
     the party's hunt_parties.hold_seat at instance.hold_seat (lane/c-hunt-screens-server, 2026-12-08-party-hold.sql,
     in the replayed chain; the arm sets the column as hr_party_hold_set would, rolled back). The door and the tick
     share this read; it reaches the LEADING member's hero as the seat, and no other hero's; the proposal's world
     holds that seat's unit (holdNext, and `hold` too in a world made in this window); a seat that is no member's
     names no unit, so the tanks take turns. */
  'HOLD-SEAT': async (db, M) => inTx(db, async () => {
    const problems = [];
    const h = await hunter(db, M, { party: [{ ...STRONG }, { ...STRONG }] });
    const exec = makeExec(db);
    const hold = (seat) => db.query('update public.hunt_parties set hold_seat = $2 where id = $1', [h.party, seat]);
    const at = h.from + 120000;
    await hold(1);
    const plan = await M.HS.readHuntSettle({ exec, user: UIDS[0], slot: 0, grounds: groundsOf(M), atMs: at }, 'tick');
    if (plan.answer) return [`CONTROL: the read answered ${JSON.stringify(plan.answer).slice(0, 200)}`];
    if (plan.inst.hold_seat !== 1) return [`hr_hunt_instance_read carries instance.hold_seat ${JSON.stringify(plan.inst.hold_seat)}, not the party's 1`];
    const lead = plan.members.filter((m) => m.hero.lead === true);
    if (lead.length !== 1) return [`CONTROL: ${lead.length} leading member(s) in the party read`];
    const heroes = JSON.stringify(plan.members.map((m) => [m.seat, m.hero.lead, m.hero.hold]));
    if (lead[0].hero.hold !== 1 || plan.members.some((m) => m !== lead[0] && m.hero.hold !== null)) problems.push(`the hold seat reached the heroes as [seat, lead, hold] ${heroes}`);
    const fresh = !plan.inst.world;
    const p = await M.HS.proposeHuntSettle(plan, plan.toMs, 0);
    const seat1 = plan.members.find((m) => m.seat === 1);
    const row = seat1 && p.commit && p.commit.members.find((x) => String(x.user) === String(seat1.user) && Number(x.slot) === Number(seat1.slot));
    const unit = row && row.hunt ? row.hunt.unit_id : null;
    const w = p.commit && p.commit.settle.world ? M.WS.decode(JSON.parse(p.commit.settle.world)) : null;
    if (!Number.isInteger(unit) || !w) return [...problems, `CONTROL: no unit for seat 1 (${unit}) or no world proposed`];
    if (w.holdNext !== unit || (fresh && w.hold !== unit)) problems.push(`the proposed world holds ${w.hold} / next ${w.holdNext}, not seat 1's unit ${unit}${fresh ? ' (a world made in this window)' : ''}`);
    /* a hold seat that is no member's (seat 3 of a party of two): no unit, the tanks take turns */
    await hold(3);
    const none = await M.HS.readHuntSettle({ exec, user: UIDS[0], slot: 0, grounds: groundsOf(M), atMs: at }, 'tick');
    const pn = none.answer ? null : await M.HS.proposeHuntSettle(none, none.toMs, 0);
    const wn = pn && pn.commit && pn.commit.settle.world ? M.WS.decode(JSON.parse(pn.commit.settle.world)) : null;
    if (!wn || wn.holdNext !== null || wn.hold !== null) problems.push(`a hold seat with no member proposed hold ${wn && wn.hold} / next ${wn && wn.holdNext}, not take turns (null)`);
    return problems;
  }),
  /* PARTY-RESTART (live P1 2026-10-20): a party instance restarted after its last session ended keeps
     its swing counter but no world; the first settle of the new hunt must count on from that counter
     (the commit's CAS), not from 0 (session_moved on every fire, the hunt frozen). */
  'PARTY-RESTART': async (db, M) => inTx(db, async () => {
    const problems = [];
    const h = await hunter(db, M, { party: [{ ...STRONG }, { ...STRONG }] });
    await db.query('update public.hunt_instances set world = null, world_swing = 112 where id = $1', [h.inst]);
    const r = await settleTo(db, M, h.from + 120000, { raw: true });
    if (!r.res || r.res.ok !== true) problems.push(`a restarted instance's settle answered ${JSON.stringify(r.res || r.skipped).slice(0, 200)}`);
    else if (!(Number(r.res.instance.world_swing) > 112)) problems.push(`the restarted world swing ${r.res.instance.world_swing} did not count on from 112`);
    return problems;
  }),
  /* PARTY-KICK (live P1 2026-10-20): hr_hunt_close (kick / an at-once leave) clears the session's unit_id
     but not the stored world; the orphan hero kept fighting, and the analyzer tally refused every settle. */
  /* THE CLASS IS WHAT IS WORN, ON EVERY SURFACE, BOTH PATHS (blind panel 2026-11-01): a seat that swaps to a bow after joining and before the
     hunt. The server's party section, the engine's hero, the world's unit and the pay read Ranger, with the browser closed and with the hunt
     viewed; before 2027-02-18-party-truth.sql the section said Melee (shield) over a world that paid two classes. */
  'PARTY-ROLE-WORN': async (db, M) => inTx(db, async () => {
    const problems = [];
    const exec = makeExec(db);
    const DOORS = { 'the browser closed': { mode: 'tick' }, 'the hunt viewed': { mode: 'settle', bucket: null, project: true, live: true } };
    for (const [path, door] of Object.entries(DOORS)) {
      await db.query('savepoint role_worn');
      /* a real ground with no exit: the Cellar's hunt ends at Level 5 (hunt-grounds.js endsAtLevel), and these heroes are Level 25 */
      const h = await hunter(db, M, { realGround: true, hunt: 'meadowbrook_thicket', party: [{ ...STRONG }, { ...STRONG }], beforeEnter: async () => {
        await db.query(`insert into public.player_equipment (user_id, slot, equip_slot, item_id) values ($1, 0, 'weapon', 'practice_sword')
                        on conflict (user_id, slot, equip_slot) do update set item_id = excluded.item_id`, [UIDS[0]]);
        await db.query(`insert into public.player_equipment (user_id, slot, equip_slot, item_id) values ($1, 0, 'shield', 'practice_shield')
                        on conflict (user_id, slot, equip_slot) do update set item_id = excluded.item_id`, [UIDS[0]]);
        await db.query(`insert into public.player_equipment (user_id, slot, equip_slot, item_id) values ($1, 0, 'weapon', 'practice_bow')
                        on conflict (user_id, slot, equip_slot) do update set item_id = excluded.item_id`, [UIDS[1]]);
        await db.query(`delete from public.player_equipment where user_id = $1 and slot = 0 and equip_slot = 'shield'`, [UIDS[1]]);
      } });
      let paid = 0, world = null;
      for (let t = h.from + 60000; t <= h.from + 240000; t += 60000) {
        const plan = await M.HS.readHuntSettle({ exec, user: UIDS[0], slot: 0, grounds: groundsOf(M), atMs: t, ...door }, door.mode);
        if (plan.answer) return [...problems, path + ': the read answered ' + JSON.stringify(plan.answer).slice(0, 200)];
        const heroes = UIDS.slice(0, 2).map((u) => plan.members.find((m) => m.user === u).hero.role).join();
        if (heroes !== 'tank,ranger') problems.push(path + ': the engine plays ' + heroes);
        const p = await M.HS.proposeHuntSettle(plan, plan.toMs, 0);
        /* (the pay: on the Danger scale every hero earns its own Level's share, xp-share.js depthSplit; no class table, so the roles are
           this arm's subject and the pay only its CONTROL) */
        for (const e of p.out.events || []) if (e.type === 'xp' && e.amount > 0) paid += e.amount;
        world = p.commit.settle.world;
        const r = await M.HS.commitHuntSettle(exec, { ...p.commit, project: door.project || null });
        if (!r || r.ok !== true) return [...problems, path + ': the commit answered ' + JSON.stringify(r).slice(0, 200)];
      }
      const units = M.WS.decode(JSON.parse(world)).units.filter((u) => u.side === 'hero').map((u) => u.role).sort().join();
      if (units !== 'ranger,tank') problems.push(path + ': the world\'s heroes are ' + units);
      const shown = await one(db, `select public.hr_state_of($1::uuid, 0)->'party'->'members'`, [UIDS[0]]);
      const roles = shown.map((m) => M.ROLES.roleForWeapon(m.weapon, m.role_pick)).sort().join();
      if (roles !== 'ranger,tank') problems.push(path + ': the party section shows ' + roles + ' over a world of ' + units);
      if (!paid) problems.push(path + ': CONTROL: nothing was paid in four minutes');
      await db.query('rollback to savepoint role_worn');
    }
    return problems;
  }),

  'PARTY-KICK': async (db, M) => inTx(db, async () => {
    const problems = [];
    const h = await hunter(db, M, { party: [{ ...STRONG }, { ...STRONG }] });
    await settleTo(db, M, h.from + 120000);
    const gone = await one(db, 'select unit_id from public.hunt_sessions where id = $1', [h.sids[1]]);
    await db.query(`select public.hr_hunt_close($1::uuid, 'left', now(), true)`, [h.sids[1]]);
    let r;
    try { r = await settleTo(db, M, h.from + 480000, { raw: true }); } catch (e) { r = { res: { error: String(e.message) } }; }
    if (!r.res || r.res.ok !== true) return [...problems, `the settle after a kick answered ${JSON.stringify(r.res || r.skipped).slice(0, 200)}`];
    const w = JSON.stringify(r.out.world && (await import(pathToFileURL(join(ROOT, 'src/core/hunt/world-state.js')).href)).decode(JSON.parse(r.out.world)).units.filter((u) => u.side === 'hero').map((u) => u.id));
    if (!Number.isInteger(gone) || w.includes(String(gone))) problems.push(`the kicked unit ${gone} is still in the world's heroes ${w}`);
    return problems;
  }),
  /* PARTY-GRIEF (Security threat model #7; 2027-01-22-party-settle-isolation.sql): ONE member's own state refusing
     the party's settles ends only THAT member's hunt, never the others'. Seat B buys store food with a thin purse and
     sells looted bones to cover it (sell-to-cover); seat A (no shield, so B holds every pull and eats) is the victim.
     B races its OWN bag with the player's verb: between the edge's read and its commit it deposits in Storage the
     bones the window's cover sells (hr_bank_move), then takes them back, six fires in a row. Each commit is refused
     cover_over and counted on B's seat, never on the instance; the sixth ends B's hunt alone (`server`, forfeit, at
     the last accepted boundary, journalled once); A hunts on and the next settle pays its owed window, B's unit
     walked out of the world. BOTH DOORS, the same rows: the tick (browser closed) and A's own settle (hunt viewed).
     Before the fix the sixth refusal forfeited BOTH hunts. */
  'PARTY-GRIEF': async (db, M) => inTx(db, async () => {
    const problems = [];
    /* neither hero has learned a Talent (1946-talent-roads.sql): with theirs they eat too little to sell a bone */
    const GRIEFER = { minutesAgo: 25, inv: {}, bag: [], gold: 40, level: 3, talentAsks: true,   // a thin purse at the store's 3 g meal (lane/b-econ2)
      options: { supply_source: 'store', on_empty: 'end', gold_floor: 0,
        slots: [{ action: { type: 'consume', id: 'salted_trout' }, conditions: [{ metric: 'self_hp_pct', op: 'lt', value: 99 }], join: 'and' }] } };
    const h = await hunter(db, M, { party: [{ ...STRONG, talentAsks: true }, GRIEFER] });
    const [A, B] = UIDS; const [sA, sB] = h.sids;
    await db.query("delete from public.player_equipment where user_id = $1 and slot = 0 and equip_slot = 'shield'", [A]);
    /* (lane/cloud-company-flame) the race is the cover's: on the lit company flame (1160) Keep full would burn the Bones B lives on in the
       windows before it, so both companies stoke Off (a player's own choice), and the fire's share of a thin purse is the designer's
       (HANDOFFS 2026-12-05 lane/cloud-company-flame item 3) */
    for (const u of [A, B]) {
      await db.query(`insert into public.company_flame (user_id, stoke) values ($1, public.hr_flame_stoke_clamp('{"keep": "off"}'::jsonb))
                      on conflict (user_id) do update set stoke = excluded.stoke`, [u]);
    }
    /* A bone is worth one store meal, read off the store's row (tests/settle-hooks.mjs H-COVER sets 50 g: one pickup covers a meal),
       so every meal past the purse sells a bone and a window that eats more meals than it loots bones sells from the bag: the
       race. At 50 g one bone covered three meals, and on the formula's rats (lane/b-ground-formula-2: fewer bites, coin
       [1, 2]) the 20 minutes held two covers, each of a bone the same window looted. */
    /* the store's Salted Trout (its derived price, lane/econ-levers: the 8 g shrimp let the coins outrun the meals) */
    const meal = M.SB.BASIC_SUPPLIES.find((x) => x.id === 'salted_trout').price;
    await db.query('insert into public.hr_hunt_cover_items (item_id, unit) values ($1, $2) on conflict (item_id) do update set unit = $2', ['bones', 1]);   // (a bone is worth 1 gp since 3170: with an Armor Expertise B eats less)
    const exec = makeExec(db);
    /* (1) honest windows until the next one's proposal sells B's bones to cover its store food */
    let at = null;
    for (const t of ticksOf(30000, 20 * 60000)(h.from)) {
      const plan = await M.HS.readHuntSettle({ exec, user: A, slot: 0, grounds: groundsOf(M), atMs: t }, 'tick');
      if (plan.answer) return [...problems, `CONTROL: the honest read answered ${plan.answer.reason}`];
      const p = await M.HS.proposeHuntSettle(plan, plan.toMs, 0);
      if (!p.out.accrued) continue;
      const b = p.commit.members.find((x) => String(x.user) === B);
      /* a race the griefer can win: the cover sells more bones than this window itself loots (those reach the bag in the commit) */
      if (b && Number((b.hunt.cover || {}).bones) > Number(((b.delta || {}).items || {}).bones || 0)) { at = t; break; }
      const res = await M.HS.commitHuntSettle(exec, { ...p.commit, project: null });
      if (!res || res.ok !== true) return [...problems, `CONTROL: an honest window was refused ${JSON.stringify(res).slice(0, 200)}`];
    }
    if (at === null) return [...problems, 'CONTROL: in 20 minutes no window sold B\'s bones to cover its store food'];
    const unitB = await one(db, 'select unit_id from public.hunt_sessions where id = $1', [sB]);
    const bank = async (dir, qty) => {
      await db.query('delete from public.hr_rate_counters');   // the bank gate is not under test
      await asUser(db, B);
      const r = await one(db, "select public.hr_bank_move(0, 'bones', $1::bigint, $2, $3::uuid)", [qty, dir, idem()]);
      await db.query("select set_config('request.jwt.claim.sub', '', true)");
      if (!r || r.ok !== true) throw new Error(`B's ${dir} of ${qty} bones answered ${JSON.stringify(r).slice(0, 200)}`);
    };
    /* THE RACE, on the commit statement itself: B's bones leave the bag after the read, come back after the commit */
    const grief = async (text, params) => {
      if (!M.HS.HUNT_APPLIES.includes(text)) return exec(text, params);
      const held = Number(await one(db, "select coalesce((select qty from public.player_inventory where user_id = $1 and slot = 0 and item_id = 'bones'), 0)", [B]));
      if (held > 0) await bank('deposit', held);
      try { return await exec(text, params); } finally { if (held > 0) await bank('withdraw', held); }
    };
    const gold = async (u) => Number(await one(db, 'select coalesce((select w.gold from public.account_wallet w where w.user_id = $1), 0)', [u]));
    const rows = {};
    await db.query('savepoint party_grief');
    for (const door of ['tick', 'settle']) {
      const fire = (atMs) => M.HS.settleHunt({ exec: grief, user: A, slot: 0, mode: door, grounds: groundsOf(M), atMs,
        ...(door === 'tick' ? { session: sA } : { project: true, live: true, minWindowMs: 0 }) });
      const g0 = await gold(A); const kills0 = (await snapshot(db, sA, A)).tally.kills;
      const answers = [];
      for (let i = 0; i < 6; i++) answers.push(await fire(at));
      if (answers.some((v) => v.outcome !== 'refused' || v.reason !== 'cover_over')) {
        problems.push(`${door}: CONTROL: the six raced fires answered ${answers.map((v) => v.outcome + '/' + v.reason).join(', ')}, not cover_over`);
        break;
      }
      const s = (await q(db, `select id, ended_at, floor(extract(epoch from ended_at) * 1000)::bigint::text as ended_ms, end_reason, forfeit, refusals from public.hunt_sessions where id = any($1::uuid[])`, [h.sids]))
        .reduce((o, r) => ({ ...o, [r.id]: r }), {});
      const inst = (await q(db, 'select refusals, floor(extract(epoch from settled_to) * 1000)::bigint::text as at from public.hunt_instances where id = $1', [h.inst]))[0];
      /* THE BUG: A's hunt ended with B's sixth refusal */
      if (s[sA].ended_at !== null) problems.push(`${door}: B's refusals ended A's hunt (${s[sA].end_reason}, forfeit ${s[sA].forfeit})`);
      if (inst.refusals > 1) problems.push(`${door}: B's refusals were counted on the instance (${inst.refusals})`);
      if (s[sB].end_reason !== 'server' || s[sB].forfeit !== true || s[sB].refusals !== 6 || Number(s[sB].ended_ms) !== Number(inst.at)) {
        problems.push(`${door}: the griefer's own hunt did not end at the last accepted boundary: ${JSON.stringify(s[sB])}`);
      }
      const forfeits = await q(db, "select session_id from public.player_ledger where session_id = any($1::uuid[]) and kind = 'hunt' and intent = 'window_forfeit' and coalesce(gold, 0) = 0", [h.sids]);
      if (forfeits.length !== 1 || forfeits[0].session_id !== sB) problems.push(`${door}: window_forfeit rows on ${JSON.stringify(forfeits.map((f) => f.session_id === sA ? 'A' : 'B'))}, want B once`);
      if (await gold(A) !== g0 || (await snapshot(db, sA, A)).tally.kills !== kills0) problems.push(`${door}: a refused window paid A`);
      /* A hunts on: the next fire pays its owed window, and B's unit has walked out of the world */
      const next = await fire(at + 90000);
      if (next.outcome !== 'paid') problems.push(`${door}: A's next settle answered ${next.outcome}/${next.reason}`);
      const w = await one(db, 'select world from public.hunt_instances where id = $1', [h.inst]);
      const heroes = w ? M.WS.decode(JSON.parse(w)).units.filter((u) => u.side === 'hero').map((u) => u.id) : [];
      if (heroes.includes(unitB)) problems.push(`${door}: the forfeited seat's unit ${unitB} still fights (${heroes})`);
      const a = await snapshot(db, sA, A);
      if (a.session.ended_at !== null || !(a.tally.kills > kills0)) problems.push(`${door}: A did not hunt on (ended ${a.session.end_reason}, kills ${kills0} -> ${a.tally.kills})`);
      rows[door] = [a, await snapshot(db, sB, B)];
      await db.query('rollback to savepoint party_grief');
    }
    if (rows.tick && rows.settle && canon(rows.tick) !== canon(rows.settle)) problems.push(`the browser-closed and hunt-viewed doors wrote different rows ${firstDiff(canon(rows.tick), canon(rows.settle))}`);
    return problems;
  }),
  /* PARTY-WORLD (#73; 2027-02-10-party-instance-reset.sql): a refusal the SHARED world causes is the instance's, though it
     trips inside the first member's half. The live case was the ground's catalogue under-bounding what the engine drops
     (the Mosslight spawn-row gap); here the ground's monsters' gold bound is 0, so every window that pays coins is refused
     value_over in seat 0's half. Six fires in a row are counted on the INSTANCE (no seat charged) and the sixth ends BOTH
     hunts at once: the same reason, at the last accepted boundary, one window_forfeit row each, nothing paid. Before the
     fix the count was seat 0's, its sixth ended A alone and B needed six more. BOTH DOORS, the same rows: the tick
     (browser closed) and A's own settle (hunt viewed). */
  'PARTY-WORLD': async (db, M) => inTx(db, async () => {
    const problems = [];
    const h = await hunter(db, M, { party: [{ ...STRONG }, { ...STRONG }] });
    const [A, B] = UIDS; const [sA, sB] = h.sids;
    await settleTo(db, M, h.from + 120000);
    const at = h.from + 300000;
    /* THE WORLD'S FAULT: the catalogue bounds this ground's coins at 0 (no member state is touched) */
    await db.query(`update public.hr_hunt_kill_bounds set gold_max = 0
                     where monster_id in (select sp.monster_id from public.hr_hunt_ground_spawns sp where sp.hunt_id = 'mill_cellar')`);
    const gold = async (u) => Number(await one(db, 'select coalesce((select w.gold from public.account_wallet w where w.user_id = $1), 0)', [u]));
    const counts = async () => (await q(db, `select (select refusals from public.hunt_instances where id = $1) as inst,
                                                   (select coalesce(sum(refusals), 0)::int from public.hunt_sessions where id = any($2::uuid[])) as seats`, [h.inst, h.sids]))[0];
    const rows = {};
    await db.query('savepoint party_world');
    for (const door of ['tick', 'settle']) {
      const fire = (atMs) => M.HS.settleHunt({ exec: makeExec(db), user: A, slot: 0, mode: door, grounds: groundsOf(M), atMs,
        ...(door === 'tick' ? { session: sA } : { project: true, live: true, minWindowMs: 0 }) });
      const g0 = [await gold(A), await gold(B)];
      const answers = [];
      for (let i = 1; i <= 6; i++) {
        answers.push(await fire(at));
        const c = await counts();
        if (i < 6 && (c.inst !== i || c.seats !== 0)) problems.push(`${door}: world refusal ${i} counted instance ${c.inst} / seats ${c.seats}, want ${i} / 0`);
      }
      if (answers.some((v) => v.outcome !== 'refused' || v.reason !== 'value_over')) {
        problems.push(`${door}: CONTROL: the six fires answered ${answers.map((v) => v.outcome + '/' + v.reason).join(', ')}, not value_over`);
        break;
      }
      const s = await q(db, `select id, floor(extract(epoch from ended_at) * 1000)::bigint::text as ended_ms, end_reason, forfeit
                               from public.hunt_sessions where id = any($1::uuid[]) order by user_id`, [h.sids]);
      const inst = (await q(db, 'select refusals, floor(extract(epoch from settled_to) * 1000)::bigint::text as at from public.hunt_instances where id = $1', [h.inst]))[0];
      /* THE BUG: only the culprit's seat ended; its partner hunted on into six more refusals */
      if (s.some((r) => r.end_reason !== 'server' || r.forfeit !== true || r.ended_ms !== inst.at)) {
        problems.push(`${door}: the sixth world refusal did not end every seat at the boundary ${inst.at}: ${JSON.stringify(s)}`);
      }
      if (inst.refusals !== 0) problems.push(`${door}: the instance kept ${inst.refusals} strikes after its forfeit`);
      const forfeits = await q(db, `select session_id, meta->>'code' as code from public.player_ledger
                                     where session_id = any($1::uuid[]) and kind = 'hunt' and intent = 'window_forfeit' and coalesce(gold, 0) = 0`, [h.sids]);
      if (forfeits.length !== 2 || new Set(forfeits.map((f) => f.session_id)).size !== 2 || forfeits.some((f) => f.code !== 'value_over')) {
        problems.push(`${door}: window_forfeit rows ${JSON.stringify(forfeits.map((f) => [f.session_id === sA ? 'A' : 'B', f.code]))}, want A and B once each, value_over`);
      }
      if (await gold(A) !== g0[0] || await gold(B) !== g0[1]) problems.push(`${door}: a refused window paid a member`);
      rows[door] = [await snapshot(db, sA, A), await snapshot(db, sB, B)];
      await db.query('rollback to savepoint party_world');
    }
    if (rows.tick && rows.settle && canon(rows.tick) !== canon(rows.settle)) problems.push(`the browser-closed and hunt-viewed doors wrote different rows ${firstDiff(canon(rows.tick), canon(rows.settle))}`);
    return problems;
  }),
  'PARTY-VIEW': async (db, M) => inTx(db, async () => {
    const problems = [];
    const { partyOf } = await import(pathToFileURL(join(ROOT, 'src/session/hunt-sections.js')).href);
    const { SESSION_CONFIG } = await import(pathToFileURL(join(ROOT, 'src/session/config.js')).href);
    const h = await hunter(db, M, { party: [{ ...STRONG }, { ...STRONG }] });
    await run(db, M, h.from, ticksOf(90000, 6 * 60000));
    const env = await one(db, 'select public.hr_state_of($1::uuid, 0)', [UIDS[0]]);
    const cs = { read: (k) => env[k] };
    const a = await snapshot(db, h.sids[0], UIDS[0]); const b = await snapshot(db, h.sids[1], UIDS[1]);
    const p = partyOf(cs);
    if (!p) return [`the client reads no party out of the server's section: ${JSON.stringify(env.party).slice(0, 300)}`];
    const units = [a.session.unit, b.session.unit];
    if (p.members.length !== 2 || p.members.map((m) => m.unit).join() !== units.join()) problems.push(`the panel's members are units ${p.members.map((m) => m.unit)}, the sessions' are ${units}`);
    if (p.self !== a.session.unit) problems.push(`self is ${p.self}, the viewer's unit is ${a.session.unit}`);
    if (!units.includes(p.leader)) problems.push(`the leader ${p.leader} is no member's unit`);
    for (const m of p.members) {
      const miss = ['hp', 'hpMax', 'mana', 'manaMax', 'dealt', 'healed', 'level'].filter((k) => m[k] === null || m[k] === undefined);
      if (miss.length) problems.push(`member ${m.unit} has no ${miss.join(', ')}`);
      if (!m.name || !m.role) problems.push(`member ${m.unit} has name ${m.name} / role ${m.role}`);
      if (!(m.hpMax > 0) || m.hp > m.hpMax) problems.push(`member ${m.unit} HP ${m.hp} / ${m.hpMax}`);
    }
    if (!p.members.some((m) => m.dealt > 0 && m.dps > 0)) problems.push(`no member dealt anything over six minutes: ${JSON.stringify(p.members.map((m) => [m.dealt, m.dps]))}`);
    const acc = env.account;
    if (!acc || acc.max_concurrent !== SESSION_CONFIG.maxConcurrentCharacters) problems.push(`account is ${JSON.stringify(acc)}, the config says ${SESSION_CONFIG.maxConcurrentCharacters}`);
    /* A solo hunt is a party of one. */
    const soloEnv = await one(db, 'select public.hr_hunt_party_view($1::uuid, 0)', [UIDS[2]]);
    if (soloEnv !== null) problems.push(`a character with no hunt and no party has a party section: ${JSON.stringify(soloEnv).slice(0, 200)}`);
    return problems;
  }),
  /* A SEAT'S LOW STAMINA IS ITS POOL, BOTH PATHS (2027-04-26-party-stamina-truth.sql; the full-game audit's F7, 2026-11-15). Seat 1 ran
     dry and rested 16 minutes before this hunt: nothing wrote its pool, so the stored column is 0 while the pool is 16 min. At the Start
     its leader's envelope warns of nothing (the column read "1 min left" there). Two minutes hunted, settled by the world tick with the
     browser closed and again by a viewer's instants: the pool is at the line or under, the leader's envelope warns with the number the
     seat's own stamina section shows, and both doors say the same. */
  'PARTY-STAMINA-POOL': async (db, M) => inTx(db, async () => {
    const problems = [];
    const h = await hunter(db, M, { party: [{ ...STRONG }, { ...STRONG }] });
    await db.query(`update public.player_state set stamina_ms = 0, stamina_at = (select hunt_from - interval '16 minutes' from public.hunt_sessions where id = $2)
                     where user_id = $1 and slot = 0`, [UIDS[1], h.sids[1]]);
    const seat1 = async (reader) => ((((await one(db, `select public.hr_state_of($1::uuid, 0)->'party'`, [reader])) || {}).members) || []).find((m) => m.seat === 1) || {};
    const atStart = await seat1(UIDS[0]);
    if (atStart.hunting !== true || atStart.stamina_low_ms !== null) problems.push(`[F7] at the Start a seat with 16 min rested (stored pool 0) is shown to its leader with ${atStart.stamina_low_ms} ms left`);
    const go = async (cuts) => {
      await run(db, M, h.from, cuts);
      return { party: (await seat1(UIDS[0])).stamina_low_ms, self: (await seat1(UIDS[1])).stamina_low_ms,
        own: await one(db, `select public.hr_state_of($1::uuid, 0)->'stamina'`, [UIDS[1]]) };
    };
    await db.query('savepoint party_stamina');
    const tick = await go(ticksOf(10000, 120000));
    await db.query('rollback to savepoint party_stamina');
    const viewed = await go((from) => [from + 7001, from + 33333, from + 120000]);
    for (const [door, s] of [['the browser closed', tick], ['the hunt viewed', viewed]]) {
      if (!s.own || s.own.hunting !== true || !(s.own.ms > 0 && s.own.ms <= 900000)) { problems.push(`CONTROL (${door}): after two minutes the seat's own stamina section reads ${JSON.stringify(s.own)}, want a hunting pool at 15 min or under`); continue; }
      if (s.party !== s.own.ms) problems.push(`${door}: the leader is shown ${s.party} ms for a seat whose own stamina section says ${s.own.ms}`);
      if (s.self !== s.own.ms) problems.push(`${door}: the seat's party row shows itself ${s.self} ms, its stamina section ${s.own.ms}`);
    }
    if (tick.party !== viewed.party) problems.push(`the tick left the seat's warning at ${tick.party} ms and a viewer's settles at ${viewed.party}`);
    return problems;
  }),
  /* TOWN-DEFAULTS (Tyler 2026-10-25: the whole bar is configurable in town; 2027-01-25-town-defaults.sql + its generated
     hr_hunt_role_defaults): an option the hero never set reads what the ENGINE would play (hunt-spawn.js heroSetup over
     roles.js defaultSettings for its role and party; GOLD_FLOOR.default for the gold to keep): alone in town, in a party
     in town (a Healer beside a shield Melee: its chase and target differ from alone), in a hunt before its first settle,
     and the first settle's unit then carries exactly that pick, so the server and the engine cannot disagree. A saved
     option wins. Before the fix all five read null out of a hunt. */
  'TOWN-DEFAULTS': async (db, M) => inTx(db, async () => {
    const problems = [];
    const { defaultSettings } = await import(pathToFileURL(join(M.root, 'src/core/hunt/roles.js')).href);
    const view = (u) => one(db, 'select public.hr_hunt_settings_view($1::uuid, 0)', [u]);
    const bar = (v) => canon({ target_mode: v.target_mode, stance: v.stance, distance: v.distance, chase: v.chase, gold_floor: v.gold_floor });
    const engine = (role, party) => {
      const d = defaultSettings(role, party);
      return canon({ target_mode: d.tmode, stance: d.stance, distance: d.dist, chase: d.chase, gold_floor: M.HSD.GOLD_FLOOR.default });
    };
    /* (1) alone in town, nothing set; then a saved stance wins */
    await character(db, M, UIDS[2], { inv: {} });
    const alone = await view(UIDS[2]);
    if (!alone.role || bar(alone) !== engine(alone.role, [alone.role])) problems.push(`alone in town the bar reads ${bar(alone)}, the engine plays ${alone.role && engine(alone.role, [alone.role])}`);
    const other = alone.stance === 'defensive' ? 'offensive' : 'defensive';
    await asUser(db, UIDS[2]);
    const set = await one(db, 'select public.hr_action_set_options(0, 0, $1::jsonb, $2::uuid)', [JSON.stringify({ stance: other }), idem()]);
    await db.query("select set_config('request.jwt.claim.sub', '', true)");
    if (!set || set.ok !== true) return [...problems, 'CONTROL: the stance was refused ' + JSON.stringify(set).slice(0, 160)];
    if ((await view(UIDS[2])).stance !== other) problems.push(`a saved stance ${other} reads ${(await view(UIDS[2])).stance}`);
    /* (2) a party in town: seat 1 takes up the practice staff (a Healer) beside seat 0's sword and shield */
    let town = null;
    const h = await hunter(db, M, { party: [{ ...STRONG }, { ...STRONG }], beforeEnter: async () => {
      await db.query("delete from public.player_equipment where user_id = $1 and slot = 0 and equip_slot in ('shield', 'weapon')", [UIDS[1]]);
      await db.query("insert into public.player_equipment (user_id, slot, equip_slot, item_id) values ($1, 0, 'weapon', 'practice_staff')", [UIDS[1]]);
      town = [await view(UIDS[0]), await view(UIDS[1])];
    } });
    const roles = town.map((v) => v.role);
    if (roles.join() !== 'tank,healer') return [...problems, 'CONTROL: the party plays ' + roles.join()];
    if (engine('healer', ['healer']) === engine('healer', roles)) return [...problems, 'CONTROL: a Healer plays the same alone and in this party'];
    for (const [i, v] of town.entries()) if (bar(v) !== engine(v.role, roles)) problems.push(`seat ${i} (${v.role}) in town reads ${bar(v)}, the engine plays ${engine(v.role, roles)}`);
    /* (3) in the hunt, before its first settle (no unit yet) */
    const before = [await view(UIDS[0]), await view(UIDS[1])];
    for (const [i, v] of before.entries()) if (bar(v) !== engine(v.role, roles)) problems.push(`seat ${i} before the first settle reads ${bar(v)}, the engine plays ${engine(v.role, roles)}`);
    /* (4) the first settle spawns the units: the view now reads them, and they carry exactly that pick */
    await settleTo(db, M, h.from + 60000);
    if (await one(db, 'select count(*)::int from public.hunt_sessions where id = any($1::uuid[]) and unit_id is not null', [h.sids]) !== 2) return [...problems, 'CONTROL: the first settle placed no units'];
    const after = [await view(UIDS[0]), await view(UIDS[1])];
    for (const [i, v] of after.entries()) if (bar(v) !== bar(before[i])) problems.push(`seat ${i}'s unit plays ${bar(v)}, the bar showed ${bar(before[i])}`);
    return problems;
  }),
  /* FIRST-MANA (2027-01-25-town-defaults.sql): before a hunt's first settle (no world yet) the hero's own hunt section and
     every hunting member's party row read the hero's FULL mana (hunt-spawn.js heroUnit starts a hero at maxMana), as HP
     reads its stored value; the client's readers get a number, never "–". After the settle the pose's figure. */
  'FIRST-MANA': async (db, M) => inTx(db, async () => {
    const problems = [];
    const { partyOf, huntOf } = await import(pathToFileURL(join(ROOT, 'src/session/hunt-sections.js')).href);
    const h = await hunter(db, M, { party: [{ ...STRONG }, { ...STRONG }] });
    const maxes = await Promise.all(UIDS.slice(0, 2).map(async (u) => Number((await one(db, 'select public.hr_vitals_of($1::uuid, 0)', [u])).max_mana)));
    const read = async (label, full) => {
      const env = await one(db, 'select public.hr_state_of($1::uuid, 0)', [UIDS[0]]);
      const cs = { read: (k) => env[k] };
      const me = huntOf(cs); const p = partyOf(cs);
      if (!me || !p) { problems.push(`${label}: the client reads no hunt or party (${!!me}/${!!p})`); return; }
      if (!Number.isFinite(me.hero.mana) || me.hero.manaMax !== maxes[0] || (full && me.hero.mana !== maxes[0]) || me.hero.mana > me.hero.manaMax) {
        problems.push(`${label}: the hero reads mana ${me.hero.mana} of ${me.hero.manaMax} (max ${maxes[0]})`);
      }
      const seen = p.members.map((m) => [m.mana, m.manaMax]);
      if (p.members.length !== 2 || p.members.some((m) => !Number.isFinite(m.mana) || !Number.isFinite(m.manaMax) || m.mana > m.manaMax
          || (full && m.mana !== m.manaMax)) || canon(p.members.map((m) => m.manaMax).sort()) !== canon(maxes.slice().sort())) {
        problems.push(`${label}: the party rows read mana ${canon(seen)} (maxima ${canon(maxes)})`);
      }
    };
    await read('before the first settle', true);
    await settleTo(db, M, h.from + 60000);
    await read('after the first settle', false);
    return problems;
  }),
  /* A REFUSED WINDOW NEVER TRAPS A HERO (2026-11-16-hunt-density-bounds.sql): the sixth refused commit in a row
     forfeits the pending window. Nothing of it is paid; every session ends at the last accepted boundary, `left`
     when its hero asked to leave, `server` otherwise, journalled once. A landed commit starts the count over. */
  FORFEIT: async (db, M) => inTx(db, async () => {
    const problems = [];
    const h = await hunter(db, M, { ...STRONG, minutesAgo: 10 });
    await settleTo(db, M, h.from + 60000);
    const gold = async () => Number(await one(db, 'select coalesce((select w.gold from public.account_wallet w where w.user_id = $1), 0)', [UID]));
    const g0 = await gold();
    const at0 = Number(await one(db, 'select floor(extract(epoch from settled_to) * 1000)::bigint from public.hunt_instances where id = $1', [h.inst]));
    const forged = (c) => { c.members[0].delta.journal.meta.kills = 100000; };
    const refuse = async (n, toMs = h.from + 120000) => {
      let r = null;
      for (let i = 0; i < n; i++) {
        r = await settleTo(db, M, toMs, { tamper: forged });
        if (!r.res) throw new Error(`refusal ${i + 1} of ${n} was not offered: ${JSON.stringify(r).slice(0, 200)}`);
      }
      return r;
    };
    const open = async () => (await one(db, 'select count(*) from public.hunt_sessions where id = $1 and ended_at is null', [h.sid])) > 0;
    const counts = async () => (await q(db, 'select (select refusals from public.hunt_instances where id = $1) i, (select refusals from public.hunt_sessions where id = $2) s', [h.inst, h.sid]))[0];
    /* Consecutive, per counter: five refusals, a landed window, five more: the hunt never forfeits, and each time the
       five sit on the counter the code belongs to (`on`: 'seat' or 'instance'), the other at 0. A landed commit that
       kept the old count would make the sixth forfeit here. Each leg is judged alone (its own savepoint). */
    const consecutive = async (label, tamper, code, on) => {
      const want = on === 'seat' ? { i: 0, s: 5 } : { i: 5, s: 0 };
      await db.query('savepoint forfeit');
      for (const [round, toMs] of [['five', h.from + 120000], ['five more after a landed window', h.from + 180000]]) {
        if (round !== 'five') {
          const honest = await settleTo(db, M, h.from + 120000, { raw: true });
          if (!honest.res || honest.res.ok !== true) { problems.push(`${label}: a landed window after five refusals answered ${JSON.stringify(honest.res).slice(0, 200)}`); break; }
        }
        let r = null;
        for (let i = 0; i < 5 && !r?.res?.forfeit; i++) r = await settleTo(db, M, toMs, { tamper });
        const c = await counts();
        if (!r.res || r.res.error !== code || r.res.forfeit || !(await open()) || c.i !== want.i || c.s !== want.s) {
          problems.push(`${label}: ${round} ${code} refusals answered ${JSON.stringify(r.res || r).slice(0, 160)}, counts ${JSON.stringify(c)}, want ${JSON.stringify(want)} and the hunt open`
            + (round === 'five' ? '' : ` (the landed commit did not start the ${on}'s count over)`));
          break;
        }
      }
      await db.query('rollback to savepoint forfeit');
    };
    /* THE SEAT (2027-01-22-party-settle-isolation.sql): an OWN-STATE code (the member's own half raises it: here a
       store buy of an id the store does not sell) counts on the member's seat, never on the instance. */
    await consecutive('own state', (c) => { c.members[0].hunt.buys = { dragon_scale: 1 }; }, 'not_for_sale', 'seat');
    /* THE INSTANCE, A WORLD CODE (#73, 2027-02-10-party-instance-reset.sql): the engine's kills past the ground's bound
       trip inside the member's half, yet count on the instance, never on the seat. */
    await consecutive('world code', forged, 'kills_over', 'instance');
    /* THE INSTANCE'S OWN (a malformed world swing: no member's half is reached; 2027-01-22-party-settle-isolation.sql). */
    await consecutive('instance own', (c) => { c.settle.world_swing = 'x'; }, 'bad_world_swing', 'instance');
    let r;
    for (const [label, leave, want] of [['hunt viewed, Leave pressed', true, 'left'], ['browser closed, no Leave', false, 'server']]) {
      if (leave) {
        await asUser(db, UID);
        const lv = await one(db, 'select public.hr_hunt_leave(0, $1::uuid)', [idem()]);
        await db.query("select set_config('request.jwt.claim.sub', '', true)");
        if (!lv || lv.ok !== true) problems.push(`${label}: the leave was refused`);
      }
      r = await refuse(6);
      const s = await snapshot(db, h.sid);
      if (!r.res || !r.res.forfeit) problems.push(`${label}: the sixth refusal answered ${JSON.stringify(r.res).slice(0, 200)}`);
      if (s.session.end_reason !== want || Date.parse(s.session.ended_at) !== at0) {
        problems.push(`${label}: the hunt ended ${s.session.end_reason} at ${s.session.ended_at}, want ${want} at ${new Date(at0).toISOString()}`);
      }
      if (await gold() !== g0) problems.push(`${label}: the forfeit moved gold ${g0} -> ${await gold()}`);
      const rows = await q(db, `select gold, meta->>'code' code from public.player_ledger where session_id = $1 and intent = 'window_forfeit' and kind = 'hunt'`, [h.sid]);
      if (rows.length !== 1 || Number(rows[0].gold) !== 0 || rows[0].code !== 'kills_over') problems.push(`${label}: the forfeit journalled ${JSON.stringify(rows)}`);
      if (Object.values(s.bag || {}).some((b) => b[1] !== 0)) problems.push(`${label}: the bag did not go home ${JSON.stringify(s.bag)}`);
      const inst = (await q(db, 'select world, refusals from public.hunt_instances where id = $1', [h.inst]))[0];
      if (inst.world !== null || inst.refusals !== 0) problems.push(`${label}: the instance kept a world or a count`);
      const next = await settleTo(db, M, h.from + 180000);
      if (next.skipped !== 'no_hunt') problems.push(`${label}: a settle after the forfeit answered ${JSON.stringify(next).slice(0, 200)}`);
      /* The forfeit is the SESSION's fact, not the ledger's: it outlives the 90-day prune of its journal row
         (2026-11-20-hunt-forfeit-durable.sql; the prune is played by deleting the row under replica mode). */
      await db.query('set local session_replication_role = replica');
      await db.query("delete from public.player_ledger where session_id = $1 and intent = 'window_forfeit'", [h.sid]);
      await db.query('set local session_replication_role = origin');
      const fv = await one(db, 'select public.hr_hunt_view($1::uuid)', [h.sid]);
      if (!fv || fv.forfeit !== true) problems.push(`${label}: once its ledger row is pruned the forfeited hunt reads forfeit ${fv && fv.forfeit}`);
      await db.query('rollback to savepoint forfeit');
    }
    return problems;
  }),
  /* A DEPLOY NEVER ENDS A HUNT (v0.2.32 live: the 12-09 catalogue applied 22 s before its edge and two watched
     party hunts were forfeited on 8-9 bad_world refusals; 2026-12-11-hunt-deploy-no-forfeit.sql + hunt-settle.js).
     A party of two on a catalogue of field list OLD; the deploy moves the catalogue to the real engine's SHAPE.
     CATALOGUE FIRST: nine settles of the engine still writing OLD are held (never counted, nothing moves), then the
     new engine lands the whole owed window from the unmoved boundary. EDGE FIRST: the new engine against the OLD
     catalogue proposes nothing (no commit, no refusal row), then lands everything once the catalogue moves. Both
     doors: the hunt viewed (the player's settle) and the browser closed (the tick). The fuse is unchanged: an
     unknown shape counts, and the replaced one counts once the grace has passed. */
  DEPLOY: async (db, M) => inTx(db, async () => {
    const problems = [];
    const h = await hunter(db, M, { party: [{ ...STRONG }, { ...STRONG }] });
    const exec = makeExec(db);
    const NEW = M.WS.SHAPE;
    const OLD = (NEW + 1) % 4294967296;
    const catalogue = async (shape) => {
      const [row] = await q(db, 'select version, fields from public.hr_hunt_world_shape where id');
      await db.query('delete from public.hr_hunt_world_shape');
      await db.query('insert into public.hr_hunt_world_shape (id, version, shape, fields) values (true, $1, $2, $3::jsonb)',
        [row.version, shape, JSON.stringify(row.fields)]);
    };
    const swapS = (text, from, to) => {
      if (typeof text !== 'string') return text;
      const w = JSON.parse(text);
      if (w.s === from) w.s = to;
      return JSON.stringify(w);
    };
    /* THE ENGINE BEFORE THE DEPLOY: the real engine writing field list OLD and reading OLD as its own. It predates
       the edge's shape check, so the read's world_shape never reaches it. */
    const oldEngine = async (text, params) => {
      if (M.HS.HUNT_APPLIES.includes(text)) {
        const st = JSON.parse(params[2]);
        st.world = swapS(st.world, NEW, OLD);
        params = [params[0], params[1], JSON.stringify(st), ...params.slice(3)];
      }
      const rows = await exec(text, params);
      /* both reads: the tick's and a viewed ask's (HUNT_READ_WATCHED_SQL, the same statement plus the watched mark) */
      if (text === M.HS.HUNT_READ_SQL || text === M.HS.HUNT_READ_WATCHED_SQL) {
        for (const r of rows) { const i = r.inst && r.inst.instance; if (i) { i.world = swapS(i.world, OLD, NEW); delete i.world_shape; } }
      }
      return rows;
    };
    const fire = (ex, door, atMs) => M.HS.settleHunt({ exec: ex, user: UID, slot: 0, mode: door, grounds: groundsOf(M), atMs,
      ...(door === 'tick' ? { session: h.sid } : { minWindowMs: 0, live: true, project: true }) });
    const inst = async () => {
      const [r] = await q(db, `select refusals, world, floor(extract(epoch from settled_to) * 1000)::bigint as to_ms
                                 from public.hunt_instances where id = $1`, [h.inst]);
      return { refusals: Number(r.refusals), shape: r.world ? JSON.parse(r.world).s : null, toMs: Number(r.to_ms) };
    };
    const open = async () => Number(await one(db, 'select count(*) from public.hunt_sessions where id = any($1::uuid[]) and ended_at is null', [h.sids]));
    const recorded = async () => Number(await one(db, `select coalesce(sum(n), 0) from public.hr_rejections
      where user_id = any($1::uuid[]) and code in ('bad_world', 'world_shape_moved')`, [UIDS.slice(0, 2)]));
    const paidMs = async (sid) => Number(await one(db, `select coalesce(sum((meta->>'ms')::bigint), 0) from public.player_ledger
      where session_id = $1 and kind = 'combat' and intent = 'accrue'`, [sid]));
    /* THE OLD ERA: the catalogue has been OLD for hours; the old engine's windows land. */
    await catalogue(OLD);
    await db.query(`update public.hunt_world_shape_move set moved_at = now() - interval '2 hours' where id`);
    for (const at of [h.from + 60000, h.from + 120000]) {
      const r = await fire(oldEngine, 'tick', at);
      if (r.outcome !== 'paid') return [`CONTROL: the old engine on its own catalogue answered ${r.outcome}/${r.reason}`];
    }
    const era = await inst();
    const at0 = era.toMs;
    if (at0 !== h.from + 120000 || era.shape !== OLD) return [`CONTROL: the OLD era settled to ${at0} with a world of shape ${era.shape}`];
    await db.query('savepoint deploy');
    for (const [order, door] of [['catalogue first', 'settle'], ['catalogue first', 'tick'], ['edge first', 'settle'], ['edge first', 'tick']]) {
      const label = `${order} / ${door === 'tick' ? 'browser closed (tick)' : 'hunt viewed'}`;
      const want = order === 'catalogue first' ? ['refused', 'world_shape_moved', 9] : ['nothing', 'world_shape_pending', 0];
      if (order === 'catalogue first') await catalogue(NEW);
      const rec0 = await recorded();
      for (let i = 1; i <= 9; i++) {
        const r = await fire(order === 'catalogue first' ? oldEngine : exec, door, at0 + i * 10000);
        if (r.outcome !== want[0] || r.reason !== want[1]) {
          problems.push(`${label}: settle ${i} in the gap answered ${r.outcome}/${r.reason}, want ${want[0]}/${want[1]}`);
          break;
        }
      }
      const g = await inst();
      if ((await open()) !== 2 || g.refusals !== 0 || g.toMs !== at0) {
        problems.push(`${label}: the gap left ${await open()} open hunt(s), count ${g.refusals}, settled to ${g.toMs} (want 2, 0, ${at0})`);
      }
      if ((await recorded()) - rec0 !== want[2]) problems.push(`${label}: the gap recorded ${(await recorded()) - rec0} world refusal(s), want ${want[2]}`);
      if (order === 'edge first') {
        /* A settle-before-mutate verb (set-activity.js collectCurrentWindow) waits for the window the gap owes
           instead of mutating ahead of it. */
        const env = await one(db, 'select public.hr_state_of($1::uuid, 0)', [UID]);
        const c = await M.SA.collectCurrentWindow({ exec, user: UID, slot: 0, env, st: { active_kind: 'combat' }, nowMs: at0 + 120000, capMs: 0 });
        if (c.outcome !== 'refused' || c.error !== 'world_shape_pending') problems.push(`${label}: a verb's settle-first in the gap answered ${c.outcome}/${c.error || c.reason}`);
        await catalogue(NEW);
      }
      /* Both landed: the new engine settles the whole owed window from the unmoved boundary (the OLD world restarts). */
      const done = await fire(exec, door, at0 + 120000);
      const a = await inst();
      if (done.outcome !== 'paid' || a.toMs !== at0 + 120000 || a.shape !== NEW || (await open()) !== 2) {
        problems.push(`${label}: after the deploy the settle answered ${done.outcome}/${done.reason}, settled to ${a.toMs} `
          + `(want ${at0 + 120000}), world shape ${a.shape}, ${await open()} open`);
      }
      for (const [k, sid] of h.sids.entries()) {
        const ms = await paidMs(sid);
        if (ms !== a.toMs - h.from) problems.push(`${label}: member ${k} was paid ${ms} ms of a ${a.toMs - h.from} ms hunt (a window lost)`);
      }
      const lost = await one(db, `select count(*)::int from public.player_ledger where session_id = any($1::uuid[]) and intent = 'window_forfeit'`, [h.sids]);
      if (lost) problems.push(`${label}: ${lost} window(s) forfeited`);
      await db.query('rollback to savepoint deploy');
    }
    /* THE FUSE IS UNCHANGED: an unknown field list counts; the replaced one counts once the grace has passed. */
    await catalogue(NEW);
    const unknown = await settleTo(db, M, at0 + 10000, { tamper: (c) => { c.settle.world = swapS(c.settle.world, NEW, (NEW + 7) % 4294967296); } });
    if (!unknown.res || unknown.res.error !== 'bad_world' || unknown.res.refusals !== 1) {
      problems.push(`an unknown world shape answered ${JSON.stringify(unknown.res).slice(0, 200)}, want bad_world counted`);
    }
    await db.query(`update public.hunt_world_shape_move set moved_at = now() - interval '31 minutes' where id`);
    const late = await fire(oldEngine, 'tick', at0 + 10000);
    const n = (await inst()).refusals;
    if (late.outcome !== 'refused' || late.reason !== 'bad_world' || n !== 2) {
      problems.push(`the replaced shape past the grace answered ${late.outcome}/${late.reason} (count ${n}), want bad_world counted`);
    }
    await db.query('rollback to savepoint deploy');
    return problems;
  }),
  VALUE: async (db, M) => inTx(db, async () => {
    const problems = [];
    const { from } = await hunter(db, M, { ...STRONG, options: { on_empty: 'end', supply_source: 'mine' },
      inv: { cooked_shrimp: 300 }, bag: [{ item: 'cooked_shrimp', qty: 300, essential: true }] });
    await settleTo(db, M, from + 60000);
    const g0 = Number(await one(db, 'select coalesce((select w.gold from public.account_wallet w where w.user_id = $1), 0)', [UID]));
    const back = (c) => { const w = JSON.parse(c.settle.world); c.settle.world_swing = c.worldSwingFrom - 1; w.w[1] = c.settle.world_swing; c.settle.world = JSON.stringify(w); };
    const endAt = (why) => (c) => { m0(c).hunt.ended = { reason: why, at: m0(c).hunt.to }; };
    const m0 = (c) => c.members[0];
    /* the same world at `n` bytes (spaces inside its object read as nothing) */
    const bound = M.TUN.HUNT_TUNING.worldMaxBytes;
    const padded = (w, n) => '{' + ' '.repeat(n - Buffer.byteLength(w, 'utf8')) + w.slice(1);
    const cases = [
      ['a window paying a fortune in gold', (c) => { m0(c).delta.gold = 1000000; }, 'value_over'],
      ['a window teaching a fortune in XP', (c) => { m0(c).delta.xp = { ...(m0(c).delta.xp || {}), melee: 1000000 }; }, 'value_over'],
      ['a window teaching a fortune in Level XP', (c) => { m0(c).delta.level_xp = 1000000; }, 'value_over'],
      ['a died end with no death', endAt('died'), 'end_not_proven'],
      ['a window dropping an item no spawn drops', (c) => { m0(c).delta.items = { ...(m0(c).delta.items || {}), dragon_scale: 1 }; }, 'value_over'],
      ['a window claiming a thousand kills', (c) => { m0(c).delta.journal.meta.kills = 1000; }, 'kills_over'],
      ['a world over the byte bound', (c) => { c.settle.world = padded(c.settle.world, bound + 1); }, 'world_too_big'],
      ['a world of another version', (c) => { const w = JSON.parse(c.settle.world); w.v += 1; c.settle.world = JSON.stringify(w); }, 'bad_world'],
      ['a world swing running backwards', back, 'bad_world_swing'],
      ['a heals_out end with food in the bag', endAt('heals_out'), 'end_not_proven'],
      ['a no_fight end two minutes into the hunt', endAt('no_fight'), 'end_not_proven'],
      /* NO-KILLS (1096-no-kills.sql): the no-kill end is proven by hunted minutes and a window with no kill, as no_fight's is */
      ['a no_kills end two minutes into the hunt', endAt('no_kills'), 'end_not_proven'],
      ['a stamina end on a full pool', endAt('stamina'), 'end_not_proven'],
      ['a store buy the hero never chose', (c) => { m0(c).hunt.buys = { salted_shrimp: 1 }; }, 'store_off'],
      ['an id the store does not sell', (c) => { m0(c).hunt.buys = { dragon_scale: 1 }; }, 'not_for_sale'],
      ['two hundred meals in one minute (the bag holds them)', (c) => { m0(c).hunt.uses = { cooked_shrimp: 200 }; }, 'too_many_uses'],
    ];
    /* Each forgery is judged alone (its own savepoint): six refusals in a row forfeit the window (FORFEIT). */
    for (const [label, tamper, code] of cases) {
      await db.query('savepoint value_case');
      const x = await settleTo(db, M, from + 120000, { tamper });
      const got = x.res && x.res.error;
      if (code ? got !== code : !(x.res && x.res.ok === false)) problems.push(`${label} answered ${JSON.stringify(x.res).slice(0, 200)}, want ${code || 'a refusal'}`);
      const g = Number(await one(db, 'select coalesce((select w.gold from public.account_wallet w where w.user_id = $1), 0)', [UID]));
      if (g !== g0) problems.push(`${label} moved gold ${g0} -> ${g}`);
      await db.query('rollback to savepoint value_case');
    }
    const honest = await settleTo(db, M, from + 120000, { raw: true });
    if (!honest.res || honest.res.ok !== true) problems.push(`an honest settle answered ${JSON.stringify(honest.res).slice(0, 200)}`);
    /* A WORLD OF THE WHOLE BOUND IS SAVED (1680-world-save-room.sql: the limits row and the table's CHECK agree), and the next window goes on from it. */
    for (const [label, to, opts] of [['a world of the whole bound', 180000, { tamper: (c) => { c.settle.world = padded(c.settle.world, bound); } }], ['the window after it', 240000, { raw: true }]]) {
      const x = await settleTo(db, M, from + to, opts).catch((e) => ({ res: { threw: String(e.message) } }));
      if (!x.res || x.res.ok !== true) { problems.push(`${label} (${bound} bytes) answered ${JSON.stringify(x.res).slice(0, 200)}`); break; }
    }
    return problems;
  }),
  /* VALUE-CEILING (1129-carry-horizon.sql SEC-C3; Security review 2026-12-04 part C, C-3, part-c-probes/p04-self-ceiling.mjs): THE LEVEL
     XP CEILING IS READ BEFORE THE CREDIT IT BOUNDS. On the Danger scale (the real Meadowbrook Thicket, a weak ground on the scale, where the hero's own Level's share is the binding ceiling) the per-kill Level XP ceiling
     is "the hero's Level and the two under it"; read after hr_apply it was the POST-credit Level, so a forged credit lifted its own ceiling.
     Two forged windows (a fortune, then the reported ceiling + 1) are each refused value_over against ONE ceiling, the same for both (it reads
     no forged credit); CONTROL: the ceiling is above zero, the ceiling + 1 would lift the hero a Level (the exploit's precondition), and the
     honest window lands. */
  'VALUE-CEILING': async (db, M) => inTx(db, async () => {
    const problems = [];
    const { from } = await hunter(db, M, { ...STRONG, realGround: true, hunt: 'meadowbrook_thicket' });
    /* the walk in and the first fights, honest; then the window a forgery claims (kills in it) */
    await settleTo(db, M, from + 120000);
    /* the hero stands 1,000 Level XP under its next Level: on Meadowbrook Thicket its own Level's share binds the ceiling (the ground's kill bound under
       it), and the forged ceiling + 1 crosses the Level (p04: a forged window lifts Levels) */
    await db.query("update public.player_state set level_xp = public.hr_char_xp_for_level(public.hr_char_level(level_xp) + 1) - 1000 where user_id = $1 and slot = 0", [UID]);
    const forge = async (lx) => {
      await db.query('savepoint value_ceiling');
      try {
        const x = await settleTo(db, M, from + 210000, { tamper: (c) => { c.members[0].delta.level_xp = lx; } });
        return x.res || {};
      } finally { await db.query('rollback to savepoint value_ceiling'); }
    };
    /* under hr_apply's per-call clamp (c_max_xp_delta 12,000,000), so the value bound is the one that answers */
    const big = await forge(10000000);
    const B = Number(big.detail && big.detail.what === 'level_xp' ? big.detail.max : big.max);
    const maxOf = (r) => Number((r.detail && r.detail.max) ?? r.max);
    if (big.error !== 'value_over' || !(B > 0)) return [`CONTROL: a forged fortune in Level XP answered ${JSON.stringify(big).slice(0, 300)}, not value_over against a ceiling above zero`];
    const x0 = Number(await one(db, 'select level_xp from public.player_state where user_id = $1 and slot = 0', [UID]));
    const lifts = Number(await one(db, 'select public.hr_char_level($1::bigint) - public.hr_char_level($2::bigint)', [x0 + B + 1, x0]));
    if (!(lifts >= 1)) problems.push(`CONTROL: the ceiling + 1 (${B + 1}) lifts the hero no Level, so a post-credit read would not move it`);
    const over = await forge(B + 1);
    if (over.error !== 'value_over') problems.push(`a window forging the ceiling + 1 (${B + 1} Level XP) answered ${JSON.stringify(over).slice(0, 300)}, not value_over`);
    else if (maxOf(over) !== B) problems.push(`the Level XP ceiling moved with the forged credit: ${B} for a fortune, ${maxOf(over)} for ${B + 1} (read after the credit)`);
    const honest = await settleTo(db, M, from + 210000, { raw: true });
    if (!honest.res || honest.res.ok !== true) problems.push(`CONTROL: the honest window answered ${JSON.stringify(honest.res).slice(0, 300)}`);
    return problems;
  }),
  /* P1 2026-10-20 (546 WORKER_RESOURCE_LIMIT): a refused instance re-simulated its whole growing
     backlog every fire. One settle simulates at most HUNT_SETTLE_SPAN_MS; the rest is owed.
     lane/c-tick-span: the span is sized to the edge's CPU — above the steady window (the 90 s flush + a 10 s
     cadence, or every steady settle would lag) and at most 3 min (a 4-hero slice at the measured p95 rate must fit
     beside HUNT_ENGINE_BUDGET_MS under EDGE_CPU_MS; tests/hunt-tick-shards.mjs OUTAGE measures it). */
  SPAN: async (db, M) => inTx(db, async () => {
    const problems = [];
    const span = M.HS.HUNT_SETTLE_SPAN_MS;
    if (!(span >= 100000 && span <= 3 * 60000)) return [`HUNT_SETTLE_SPAN_MS is ${span}, not between the 100 s steady window and 3 min`];
    if (!(M.HS.HUNT_ENGINE_BUDGET_MS > 0 && M.HS.HUNT_ENGINE_BUDGET_MS + span * 6.2 / 1000 < M.HS.EDGE_CPU_MS)) {
      problems.push(`HUNT_ENGINE_BUDGET_MS ${M.HS.HUNT_ENGINE_BUDGET_MS} + one ${span} ms slice at the 4-hero p95 rate (6.2 ms a simulated second) is not under EDGE_CPU_MS ${M.HS.EDGE_CPU_MS}`);
    }
    const { from } = await hunter(db, M, { ...STRONG, minutesAgo: 120 });
    const plan = await M.HS.readHuntSettle({ exec: makeExec(db), user: UID, slot: 0, grounds: groundsOf(M) }, 'tick');
    if (plan.answer) return [`a 2 h backlog was not offered: ${JSON.stringify(plan.answer.reason)}`];
    if (plan.toMs - plan.fromMs > span) problems.push(`one settle simulates ${plan.toMs - plan.fromMs} ms of a 2 h backlog, past the ${span} ms span`);
    const r = await settleTo(db, M, from + 3 * span);
    if (!r.res || r.res.ok !== true) problems.push(`the backlog did not catch up slice by slice: ${JSON.stringify(r.res).slice(0, 200)}`);
    return problems;
  }),
  REPLAY: async (db, M) => inTx(db, async () => {
    const problems = [];
    const { sid, from } = await hunter(db, M, STRONG);
    const a = await settleTo(db, M, from + 180000);
    const s1 = canon(await snapshot(db, sid));
    const again = await M.HS.commitHuntSettle(makeExec(db), { ...a.commit, project: null });
    if (!again || again.ok !== true || again.stage !== 'replayed') problems.push(`the same keys re-committed answered ${JSON.stringify(again).slice(0, 200)}`);
    if (canon(await snapshot(db, sid)) !== s1) problems.push('a replay moved the hunt');
    /* A stale proposal (computed before another settle moved the instance) loses the CAS. */
    const plan = await M.HS.readHuntSettle({ exec: makeExec(db), user: UID, slot: 0, grounds: groundsOf(M), atMs: from + 360000 }, 'tick');
    if (plan.answer) return [`CONTROL: the stale read answered ${JSON.stringify(plan.answer).slice(0, 300)}`];
    const stale = await M.HS.proposeHuntSettle(plan, plan.toMs, 1);
    await settleTo(db, M, from + 270000);
    const late = await M.HS.commitHuntSettle(makeExec(db), { ...stale.commit, project: null });
    if (!late || late.error !== 'session_moved') problems.push(`a stale proposal answered ${JSON.stringify(late).slice(0, 200)}`);
    return problems;
  }),
  SETTINGS: async (db, M) => inTx(db, async () => {
    const problems = [];
    const { from, inst } = await hunter(db, M, { ...STRONG, hunt: HELD_HUNT, options: { stance: 'defensive', distance: 1, chase: false } });
    await settleTo(db, M, from + 60000);
    const w = await one(db, 'select world from public.hunt_instances where id = $1', [inst]);
    const u = M.WS.decode(JSON.parse(w)).units.find((x) => x.side === 'hero');
    if (!u || u.stance !== 'defensive' || u.dist !== 1 || u.chase !== false) problems.push(`the hero's unit carries ${JSON.stringify(u && { stance: u.stance, dist: u.dist, chase: u.chase })}, not its options`);
    /* Changed mid-hunt (settled to within the edit slack first, as the client does): the next
       settle writes it onto the unit already standing in the world. */
    const nowMs = Number(await one(db, 'select floor(extract(epoch from now()) * 1000)::bigint'));
    await settleTo(db, M, nowMs - 10000);
    await asUser(db, UID);
    const ch = await one(db, 'select public.hr_action_set_options(0, 0, $1::jsonb, $2::uuid)', [JSON.stringify({ stance: 'offensive', distance: 4, chase: true }), idem()]);
    await db.query(`select set_config('request.jwt.claim.sub', '', true)`);
    if (!ch || ch.ok !== true) return [...problems, `CONTROL: the options change was refused: ${JSON.stringify(ch)}`];
    /* LEVER-HORIZON (1005-lever-horizon.sql): a fight lever plays from the first window past the seed horizon (since
       1052-settle-flush.sql the later of the settled point and the clock + one 2 s swing, + 32 s: here nowMs + 34 s). The window
       inside it keeps the unit as it stood; the server clock then moves on (pinned) and the next settle, past the horizon, writes
       the change onto the unit already standing in the world. */
    await settleTo(db, M, nowMs);
    const unitNow = async () => M.WS.decode(JSON.parse(await one(db, 'select world from public.hunt_instances where id = $1', [inst]))).units.find((x) => x.side === 'hero');
    const u1 = await unitNow();
    if (!u1 || u1.stance !== 'defensive' || u1.dist !== 1) problems.push(`the window inside the seed horizon already played the change: ${JSON.stringify(u1 && { stance: u1.stance, dist: u1.dist })}`);
    await db.query(`select set_config('hr.test_now', $1, true)`, [new Date(nowMs + 60000).toISOString()]);
    /* (a window STARTING past the horizon plays the change: the one from nowMs still starts inside it) */
    await settleTo(db, M, nowMs + 36000);
    await settleTo(db, M, nowMs + 60000);
    const u2 = await unitNow();
    /* (the saved Distance 4 is a Bow's: a close weapon stands next to its target whatever it says, hunt-roles.js heldDistance) */
    if (!u2 || u2.stance !== 'offensive' || u2.chase !== true || u2.dist !== 1) problems.push(`a mid-hunt change left the unit at ${JSON.stringify(u2 && { stance: u2.stance, chase: u2.chase, dist: u2.dist })} past its horizon`);
    return problems;
  }),
  'TICK-0': async (db, M) => inTx(db, async () => {
    const problems = [];
    const { sid, from } = await hunter(db, M, STRONG);
    await db.query('update public.hr_tick_config set enabled = true where id');
    const exec = makeExec(db);
    const fire = async (hunts) => (await M.TK.runTick({ exec, grounds: groundsOf(M),
      body: { op: 'tick', roster: [], cadence_ms: 10000, flush_ms: 90000, hunts } })).body;
    const stamped = async () => one(db, `select count(*)::int from public.player_ledger where session_id = $1 and kind = 'combat' and intent = 'accrue'`, [sid]);
    const other = await fire([{ user_id: UID, slot: 0, session_id: '00000000-0000-4000-8000-0000000c5eff' }]);
    if (!other.hunts || other.hunts.settled !== 0 || (other.hunts.reasons || {}).session_changed !== 1 || await stamped() !== 0) {
      problems.push(`a selector naming another session was not skipped by name: ${JSON.stringify(other.hunts)}`);
    }
    await db.exec(SHIM_CRYPTO + SHIM_VAULT + SHIM_NET);
    await db.query(`update public.hr_tick_config set flush_seconds = 90, cadence_seconds = 10, batch_limit = 200, lease_ms = 30000, shards = 1,
                      edge_url = 'https://nezapsylztqbbwuwembx.supabase.co/functions/v1/hr-accrue' where id`);
    await db.query('delete from net.http_request_queue');
    await db.query('select public.hr_tick_cron_run()');
    const bodies = (await q(db, `select convert_from(body, 'UTF8') as b from net.http_request_queue order by id`)).map((r) => JSON.parse(r.b)).filter((b) => Array.isArray(b.hunts));
    const huntBody = bodies[0];
    if (bodies.length !== 1 || !huntBody || huntBody.hunts.length !== 1 || huntBody.hunts[0].session_id !== sid) {
      problems.push(`the cron did not queue ONE hunts body naming this session: ${JSON.stringify(bodies).slice(0, 300)}`);
      return problems;
    }
    huntBody.hunts.push({ user_id: 'not-a-uuid', slot: 0, session_id: sid });
    const f = (await M.TK.runTick({ exec, grounds: groundsOf(M), body: huntBody })).body;
    const to = Number(await one(db, `select floor(extract(epoch from settled_to) * 1000)::bigint from public.hunt_sessions where id = $1`, [sid]));
    if (!f.hunts || f.hunts.settled !== 1) problems.push(`runTick did not settle the hunt cohort: ${JSON.stringify(f)}`);
    if (await stamped() !== 1) problems.push('one tick settle did not write exactly one stamped accrue row');
    if (!(to > from + 60000)) problems.push(`the session clock did not advance (${to - from} ms)`);
    return problems;
  }),
  SLOT: async (db, M) => inTx(db, async () => {
    const problems = [];
    await installGround(db);
    await db.query('insert into auth.users (id) values ($1)', [UID]);
    if (CLOSED) await db.query(`insert into public.hr_access_allowlist (user_id, note) values ($1, 's1') on conflict do nothing`, [UID]);
    await asUser(db, UID);
    for (const s of [0, 1]) {
      if (s > 0) await db.query(`insert into public.player_progress (user_id, slot, kind, key, value, period_key) values ($1, 0, 'flag', 'character_slot:' || $2, 1, '') on conflict do nothing`, [UID, s]);
      const c = await one(db, 'select public.hr_create_character($1)', [s]);
      if (!c || c.created !== true) { problems.push(`CONTROL: slot ${s} refused: ${JSON.stringify(c)}`); return problems; }
      await db.query("update public.player_state set active_kind = 'idle', active_id = null where user_id = $1 and slot = $2", [UID, s]);
    }
    await db.query('update public.hr_hunt_config set enabled = true where id');
    const e = await one(db, `select public.hr_hunt_enter(1, 'mill_cellar', '[]'::jsonb, 0, null, $1::uuid)`, [idem()]);
    if (!e || e.ok !== true) { problems.push(`CONTROL: the slot-1 hunt was refused: ${JSON.stringify(e)}`); return problems; }
    const sid = e.session.id;
    const t = "date_trunc('second', now() - interval '10 minutes')";
    await db.query(`update public.hunt_sessions set entered_at = ${t} - interval '1 minute', hunt_from = ${t}, settled_to = ${t}, next_swing_at = ${t} where id = $1`, [sid]);
    await db.query(`update public.hunt_instances set settled_to = ${t}, next_swing_at = ${t} where id = $1`, [sid]);
    await db.query(`select set_config('request.jwt.claim.sub', '', true)`);
    const inner = makeExec(db); const seen = [];
    const exec = async (text, params) => { seen.push({ text: String(text), params: params || [] }); return inner(text, params); };
    /* ONE READ A SETTLE (the 11-19 server audit row 10): the perks ride the read (HUNT_READ_SQL `perks`, by user:slot), so no statement
       names the slot for them; the engine's member must carry slot 1's own stack, read before the settle moves the clock */
    const want = await one(db, 'select public.hr_perks_of($1::uuid, 1)', [UID]);
    const plan = await M.HS.readHuntSettle({ exec: inner, user: UID, slot: 1, grounds: groundsOf(M) }, 'tick');
    const got = plan.members && plan.members[0] ? plan.members[0].perks : undefined;
    if (!want || want.ok !== true) problems.push('CONTROL: hr_perks_of answered no stack for slot 1');
    else if (JSON.stringify(got) !== JSON.stringify(want)) problems.push(`the slot-1 settle's engine input carries perks ${JSON.stringify(got === undefined ? 'none' : got).slice(0, 120)}, not slot 1's`);
    const r = await M.HS.settleHunt({ exec, user: UID, slot: 1, mode: 'tick', session: sid, grounds: groundsOf(M) });
    if (!r || r.outcome !== 'paid') problems.push(`CONTROL: the slot-1 settle did not pay (${r && r.outcome}/${r && r.reason})`);
    if (!seen.some((s) => /perks/i.test(s.text))) problems.push('CONTROL: the settle issued no perks read');
    for (const s of seen) {
      const i = s.params.findIndex((v) => v === UID);
      if (i < 0) continue;
      const slotArg = s.params[i + 1];
      if (slotArg !== 1 && slotArg !== '1') problems.push(`a slot-1 settle issued ${s.text.trim().slice(0, 70)}… with slot ${JSON.stringify(slotArg)}`);
    }
    if (await one(db, `select count(*)::int from public.player_ledger where user_id = $1 and slot = 0 and session_id = $2`, [UID, sid])) problems.push('the slot-1 hunt wrote ledger rows on slot 0');
    return problems;
  }),
  XPDOOR: async (db, M) => inTx(db, async () => {
    /* The client combat-XP door was deleted outright with the core rebuild (2026-10-27-core-schema.sql):
       no client verb mints skill XP; only the hunt settle pays it. */
    const problems = [];
    if (await one(db, `select to_regprocedure('public.hr_credit_combat_xp(integer,jsonb,text)') is not null`)) problems.push('hr_credit_combat_xp still exists');
    if (await one(db, `select exists (select 1 from public.hr_client_rpc_baseline where proname = 'hr_credit_combat_xp')`)) problems.push('the client baseline still names hr_credit_combat_xp');
    return problems;
  }),
  BESTIARY: async (db, M) => inTx(db, async () => {
    const problems = [];
    const { sid } = await hunter(db, M, STRONG);
    const exec = makeExec(db);
    const value = async () => canon(await one(db, `select jsonb_build_object('gold', coalesce((select w.gold from public.account_wallet w where w.user_id = $1), 0),
        'skills', (select jsonb_object_agg(skill_id, xp) from public.player_skills where user_id = $1 and slot = 0),
        'inv', (select jsonb_object_agg(item_id, qty) from public.player_inventory where user_id = $1 and slot = 0),
        'tally', (select jsonb_build_object('coins', t.coins, 'kills', t.kills, 'loot', t.loot) from public.hunt_session_tally t where t.session_id = $2))
      from public.player_state ps where ps.user_id = $1 and ps.slot = 0`, [UID, sid]));
    await db.query('savepoint bestiary');
    const bare = await M.HS.settleHunt({ exec, user: UID, slot: 0, mode: 'tick', session: sid, grounds: groundsOf(M) });
    const vBare = await value();
    await db.query('rollback to savepoint bestiary');
    for (const m of ['rat', 'wolf']) {
      await db.query(`insert into public.player_progress (user_id, slot, kind, key, period_key, value) values ($1, 0, 'stat', 'ev:kill_monster:' || $2, '', 20000)`, [UID, m]);
    }
    const charmed = await M.HS.settleHunt({ exec, user: UID, slot: 0, mode: 'tick', session: sid, grounds: groundsOf(M) });
    if (bare.outcome !== 'paid' || charmed.outcome !== 'paid') problems.push(`CONTROL: a settle did not pay (${bare.outcome}/${bare.reason})`);
    else if (vBare !== await value()) problems.push('20,000 counted kills priced the hunt differently from none — a ladder prices a fight again');
    return problems;
  }),
};

// ═══════════════════════════════════════════════════════════════════════
async function runArms(root, db, only) {
  const M = await loadEdge(root);
  const out = {};
  if (db) await rewindDice(db);
  for (const [name, arm] of Object.entries(ENGINE_ARMS)) {
    if (only && !only.includes(name)) continue;
    try { out[name] = await arm(M); } catch (e) { out[name] = ['threw: ' + String(e && e.stack || e).split('\n').slice(0, 4).join(' | ')]; }
  }
  if (db) {
    for (const [name, arm] of Object.entries(DB_ARMS)) {
      if (only && !only.includes(name)) continue;
      await rewindDice(db);
      try { out[name] = await arm(db, M); } catch (e) { out[name] = ['threw: ' + String(e && e.stack || e).split('\n').slice(0, 4).join(' | ')]; }
    }
  }
  return out;
}

/* JS mutants: planted in a temp copy of the edge + src/core + src/data. A name
   in [brackets] is the C2 mutant this one re-anchors (its catch is kept). */
const MUTANTS = [
  /* TALENTS (1946-talent-roads.sql): auto-spend's points played at the commit only, and the settle's read of the build */
  { arm: 'BOTH-PATH-TALENTS', name: "[talents] the engine plays the window's build, not auto-spend's points from the swing a Level arrives (C-2 lighting note)", file: join('src', 'core', 'hunt', 'road-rows.js'),
    from: 'grantsOf(standingBuild(hero.roads, level))', to: 'grantsOf(standingBuild(hero.roads, 29))' },
  { arm: 'TALENTS-LIT', name: '[talents] the settle never hands the engine that auto-spend is on', file: join(FN, 'hunt-settle.js'),
    from: "!Array.isArray(tl.weapons) ? tl : null,", to: '!Array.isArray(tl.weapons) ? { ...tl, auto: false } : null,' },
  { arm: 'TALENTS-LIT', name: '[talents] the settle never hands the engine the build', file: join(FN, 'hunt-settle.js'),
    from: "!Array.isArray(tl.weapons) ? tl : null,", to: '!Array.isArray(tl.weapons) ? null : null,' },
  { arm: 'DEPLOY', name: '[deploy v0.2.32] the edge proposes against a catalogue of another world shape', file: join(FN, 'hunt-settle.js'),
    from: '  if (worldShapePending(inst.world_shape)) {', to: '  if (false && worldShapePending(inst.world_shape)) {' },
  { arm: 'DEPLOY', name: '[deploy] a settle-before-mutate verb mutates ahead of the window a deploy gap owes', file: join(FN, 'set-activity.js'),
    from: "    if ((v.outcome === 'nothing' && !OWED_WINDOW_REASONS.includes(v.reason)) || v.outcome === 'none') {",
    to: "    if (v.outcome === 'nothing' || v.outcome === 'none') {" },
  /* CARRY-HORIZON (1129-carry-horizon.sql): no cut at the next carry, so each door lands it at its own next window: the doors part */
  { arm: 'CARRY-IN', name: '[carry-horizon] a window runs past a member\'s next carry (no cut at carry_at_ms)', file: join(FN, 'hunt-settle.js'),
    from: '  const stopMs = Math.min(trainingStopMs(where.ground, mine.session, fromMs), carryStopMs(r.members, fromMs));',
    to: '  const stopMs = trainingStopMs(where.ground, mine.session, fromMs);' },
  /* HUNT-EQUIP (1175-hunt-equip.sql): with no cut at the landing, a window that starts short of it plays past it on the old set, so the
     piece goes on wherever each door's window happened to end */
  { arm: 'HUNT-EQUIP', name: '[hunt-equip] a window runs past a piece\'s landing (no cut at carry_at_ms)', file: join(FN, 'hunt-settle.js'),
    from: '  const stopMs = Math.min(trainingStopMs(where.ground, mine.session, fromMs), carryStopMs(r.members, fromMs));',
    to: '  const stopMs = trainingStopMs(where.ground, mine.session, fromMs);' },
  { arm: 'SPAN', name: '[546 P1] a settle simulates the whole backlog again', file: join(FN, 'hunt-settle.js'),
    from: '  const toMs = Math.min(endMs, fromMs + HUNT_SETTLE_SPAN_MS);', to: '  const toMs = endMs;' },
  /* THE FLUSH (lane/c-settle-flush): the confirm door, and each reason it saves at once, planted away */
  /* THE WATCHED STAMP (lane/watched-stamp): a viewed ask that marks nothing leaves the return counting from a stale stamp */
  { arm: 'WATCHED', name: '[watched-stamp] a viewed ask reads without the mark', file: join(FN, 'hunt-settle.js'),
    from: "  const [read] = got ? [got] : await (mode === 'settle' && o.live === true && o.watch !== false", to: '  const [read] = got ? [got] : await (false' },
  { arm: 'WATCHED', name: '[watched-stamp] a viewed ask\'s save marks nothing (the mark lags the record it answered)', file: join(FN, 'hunt-settle.js'),
    from: "        watch: mode === 'settle' && o.live === true ? { user, slot } : null, tick: mode === 'tick' });", to: "        watch: null, tick: mode === 'tick' });" },
  { arm: 'FLUSH-HORIZON', name: '[settle-flush] a confirm always saves (no flush)', file: join(FN, 'hunt-settle.js'),
    from: "if (o.confirm === true && mode === 'settle' && !degraded && flushDue(plan, p.out) === null) {", to: 'if (false) {' },
  { arm: 'FLUSH-HORIZON', name: '[settle-flush] the flush never comes due', file: join(FN, 'hunt-settle.js'),
    from: "  if (plan.endMs - plan.fromMs >= HUNT_FLUSH_MS) return 'flush';\n", to: '' },
  { arm: 'FLUSH-HORIZON', name: '[settle-flush] a death waits for the flush', file: join(FN, 'hunt-settle.js'),
    from: "    if (Array.isArray(d.deaths) && d.deaths.length) return 'death';\n", to: '' },
  { arm: 'FLUSH-HORIZON', name: '[settle-flush] a Level waits for the flush', file: join(FN, 'hunt-settle.js'),
    from: "    if (Array.isArray(p.levelUps) && p.levelUps.length) return 'level';\n", to: '' },
  { arm: 'FLUSH-HORIZON', name: '[settle-flush] a rare drop waits for the flush', file: join(FN, 'hunt-settle.js'),
    from: "    if (h.hints && Array.isArray(h.hints.rare_drop) && h.hints.rare_drop.length) return 'rare';\n", to: '' },
  { arm: 'FLUSH-HORIZON', name: '[settle-flush] a pending leave waits for the flush', file: join(FN, 'hunt-settle.js'),
    from: "  if (plan.pending) return 'pending';\n", to: '' },
  { arm: 'FLUSH-HORIZON', name: '[settle-flush] an unsaved confirm sends the window\'s track and events', file: join(FN, 'hunt-settle.js'),
    from: '  return confirmedAs(o, plan, huntCheckOf(plan.inst, out, peers, plan.endMs));',
    to: '  const v = await confirmedAs(o, plan, huntCheckOf(plan.inst, out, peers, plan.endMs)); Object.assign(v.body, { hunt_track: out.track, hunt_events: out.events }); return v;' },
  { arm: 'SPAN', name: '[tick-span] the settle span is the pre-fix 15 min (a backlog body runs past the edge CPU)', file: join(FN, 'hunt-settle.js'),
    from: 'export const HUNT_SETTLE_SPAN_MS = 3 * 60000;', to: 'export const HUNT_SETTLE_SPAN_MS = 15 * 60000;' },
  { arm: 'SPAN', name: '[tick-span] the engine budget leaves no room for one slice under the edge CPU', file: join(FN, 'hunt-settle.js'),
    from: 'export const HUNT_ENGINE_BUDGET_MS = 800;', to: 'export const HUNT_ENGINE_BUDGET_MS = 1600;' },
  { arm: 'VERB-SAVE', name: 'a verb commits at the version it read before its own settle', file: join(FN, 'set-activity.js'),
    from: 'version: b?.version ?? env.version, env: b,', to: 'version: env.version, env: b,' },
  { arm: 'VERB-SAVE', name: 'a verb prices the character it read before its own settle', file: join(FN, 'settle-first.js'),
    from: 'env: collect.env || env,', to: "env: (collect.outcome === 'paid' && collect.env) || env," },
  { arm: 'TICK-2', name: '[C2 away ctx] the instance span runs with ctx.away again', file: join(FN, 'accrue-hunt.js'),
    from: '    { toMs, tickMs, seed, ground: inp.ground,', to: '    { away: true, toMs, tickMs, seed, ground: inp.ground,' },
  { arm: 'TICK-2', name: '[C2 absence watermark] the window starts at a presence watermark', file: join(FN, 'accrue-hunt.js'),
    from: 'const fromMs = Math.floor(nat(w.fromMs, -1));', to: 'const fromMs = Math.floor(nat(inp.accruedToMs, nat(w.fromMs, -1)));' },
  { arm: 'TICK-2', name: '[C2 F11 / no_topup] a deleted read returns to the hunt settle', file: join(FN, 'hunt-settle.js'),
    from: "import { huntTimeline, eventIds, worldHash } from '../../../src/core/hunt-track.js';", to: "import { huntTimeline, eventIds, worldHash } from '../../../src/core/hunt-track.js';\nexport const ATTENDED_READ = 'select * from public.hr_attended_kills($1, $2, $3)';" },
  /* A FULL BAG ENDS THE HUNT (lane/b-bag-cap; 1094-bag-full-ends-hunt.sql): the engine's half, planted away */
  { arm: 'BAG-CAP', name: '[bag full] the engine is blind to the cap (a full bag\'s new kinds go to the database)', file: 'src/core/member.js',
    from: "      if (bagCap !== null && items && Object.prototype.hasOwnProperty.call(items, id) && !(qtyOf(id) > 0 || lineHome(id))) {", to: '      if (false) {' },
  { arm: 'BAG-CAP', name: '[bag full] a full bag never ends the hunt', file: 'src/core/action-rules.js',
    from: '  bag_full: (hs) => hs.bagFull === true,', to: '  bag_full: () => false,' },
  /* lane/bag-full-party: the cascade as it was, a full bag a trigger like a Leave (the QA day-6 party came home together) */
  { arm: 'BAG-CAP-PARTY', name: '[bag full] one full bag sends the party home', file: 'src/core/combat-sim.js',
    from: "const rule = ENDS_ALONE.includes(why) ? 'fallTogether' : 'leaveTogether';", to: "const rule = 'leaveTogether';" },
  { arm: 'BAG-CAP', name: '[bag full] the hunt bag\'s lines take no space (the walk home passes the cap)', file: 'src/core/member.js',
    from: '    for (const id of Object.keys(hs.bag)) if (lineHome(id) && !(kinds.has(id) && qtyOf(id) > 0)) used++;\n', to: '' },  { arm: 'BAG-CAP', name: '[bag full] the settle hands the engine no cap', file: join(FN, 'hunt-settle.js'),
    from: 'bagCap: Number.isSafeInteger(env.state && env.state.bank_cap) && env.state.bank_cap >= 0 ? env.state.bank_cap : null,', to: 'bagCap: null,' },
  { arm: 'BAG-CAP-GROWS', name: '[bag grows] a running hunt keeps the first bag size', file: join(FN, 'hunt-settle.js'),
    from: 'bagCap: Number.isSafeInteger(env.state && env.state.bank_cap) && env.state.bank_cap >= 0 ? env.state.bank_cap : null,', to: 'bagCap: Number.isSafeInteger(env.state && env.state.bank_cap) ? Math.min(100, env.state.bank_cap) : null,' },
  { arm: 'HONE', name: 'the swing never wears the whetstone (a free +strB forever)', file: 'src/core/combat-sim.js',
    from: "      if (typeof m.wear === 'function') m.wear(atMs);\n", to: '' },
  { arm: 'HONE', name: 'a spent whetstone keeps paying its bonus', file: 'src/core/member.js',
    from: '    if (honeLeft() <= 0) unhone();\n  };', to: '  };' },
  { arm: 'RUNE-SPEND', name: '[spell-core] a spent arrow line never falls to its store row (Iron Arrows, 10-23)', file: 'src/core/hunt/abilities.js',
    from: "  return isRune(itemRow(h, id)) ? { why: 'none' } : shotLocked(h, id) ? { why: 'level' } : resolveLine(h && h.hs, id, undefined);", to: "  return isRune(itemRow(h, id)) ? { why: 'none' } : shotLocked(h, id) ? { why: 'level' } : resolveLine(h && h.hs, id, null);" },
  /* the swing prices the worn ammo's store shot in its pick (damage.js pickShot, the shot order of Andy #63), so an
     unpayable basic is decided there, before payBasic */
  { arm: 'RUNE-SPEND', name: '[spell-core] a basic supply the purse cannot buy never ends the hunt', file: 'src/core/hunt/damage.js',
    from: '  if (!got && wornShort) h.hs.goldOut = true;\n', to: '' },
  { arm: 'RUNE-SPEND', name: '[spell-core] a caster\'s basic swings free (no mana)', file: 'src/core/hunt/damage.js',
    from: '      if (row.basic) {', to: '      if (false) {' },
  { arm: 'RUNE-SPEND', name: '[spell-core] a caster\'s basic mana trains no Magic', file: 'src/core/hunt-rewards.js',
    from: "      case 'shot': {", to: "      case 'shot_': {" },
  { arm: 'RUNE-SPEND', name: '[rune-spend] a shot is priced by the loaded ammo, not the item it spent', file: 'src/core/hunt/damage.js',
    from: "  if (h && isMonster(t) && price !== undefined && (price !== h.ammo || basic) && typeof h.shotRolls === 'function') {", to: '  if (false) {' },
  { arm: 'RUNE-SPEND', name: '[rune-spend] the member prices every shot with the loaded ammo', file: 'src/core/member.js',
    from: '      if (k) e.ammo = k; else delete e.ammo;', to: '' },
  { arm: 'RUNE-SPEND', name: '[rune-spend] spent runes end a default hunt ammo_out', file: 'src/core/action-rules.js',
    from: "  if (kind === 'ammo' && storeAllowed(hs)) return false;\n", to: '' },
  { arm: 'RUNE-SPEND', name: '[spell-core] a loaded rune still prices the caster\'s blow', file: 'src/core/member.js',
    from: '  if (!e.ammo || !isRune(items && items[e.ammo])) return e;', to: '  return e;' },
  { arm: 'RUNE-SPEND', name: '[rune-spend] an unaffordable slot marks the hunt gold_out while the bar is still walked', file: 'src/core/hunt/abilities.js',
    from: "    if (s.why) return { why: s.short ? 'gold_short' : s.why === 'level' ? 'level' : 'no_stock' };", to: "    if (s.why) { if (s.short) h.hs.goldOut = true; return { why: s.short ? 'gold_short' : s.why === 'level' ? 'level' : 'no_stock' }; }" },
  { arm: 'IGNORE-AIMS', name: '[spell-content] an ignore list holds back a food or heal slot', file: 'src/core/hunt/conditions.js',
    from: ' && Number.isInteger(u.target) && aimsAtMonsters(slot)) {', to: ' && Number.isInteger(u.target)) {' },
  { arm: 'SPELL-CONTENT', name: '[spell-content] Bind Wounds casts at full health', file: 'src/core/hunt/abilities.js',
    from: "      return pct(hero) < 100 || (row.selfStatus && castsCovering(inst, [hero]).length > 0) ? hero : null;",
    to: "      return heals(row) || pct(hero) < 100 ? hero : null;" },
  { arm: 'SPELL-CONTENT', name: '[spell-content] a heal aimed at yourself finds nobody', file: 'src/core/hunt/conditions.js',
    from: "  if (subject === 'self') return cx.u.alive ? cx.u : null;\n", to: '' },
  { arm: 'SPELL-CONTENT', name: '[spell-content] Protective Ward shields nothing', file: 'src/core/hunt/abilities.js',
    from: '      shell(t);\n', to: '' },
  { arm: 'SPELL-CONTENT', name: '[spell-content] Pestilence marks nothing', file: 'src/core/hunt/abilities.js',
    from: '    if (!row.status || unlured(inst, row, m)) return;', to: "    if (!row.status || row.target === 'area' || unlured(inst, row, m)) return;" },
  { arm: 'BUFF', name: 'the hunt never re-measures the buff queue (a buff never pays)', file: 'src/core/combat-sim.js',
    from: "      if (typeof m.buffsAt === 'function') m.buffsAt(atMs);\n", to: '' },
  { arm: 'BUFF', name: '[C2 buff queue at the read clock] the queue is measured once, at the window start', file: 'src/core/member.js',
    from: '      buffsAt: (atMs) => { state.buffs = buffQueueFromServer(buffRows, atMs); },',
    to: "      buffsAt: (atMs) => { if (!state._b) { state._b = 1; state.buffs = buffQueueFromServer(buffRows, atMs); } },"  },
  { arm: 'SEED', name: 'the per-swing seed is the 32-bit FNV text mix again', file: join(FN, 'hunt-seed.js'),
    from: "    const d = createHmac('sha256', key).update(seedLabel(instanceId, domain, i), 'utf8').digest();",
    to: "    const s = secret + seedLabel(instanceId, domain, i); let h = 0x811c9dc5; for (let k = 0; k < s.length; k++) { h ^= s.charCodeAt(k); h = Math.imul(h, 0x01000193); }\n    const d = Buffer.from([h >>> 24, (h >>> 16) & 255, (h >>> 8) & 255, h & 255]);" },
  { arm: 'SEED', name: '[probe-bar fixedSeed] every swing of an instance rolls the same seed', file: join(FN, 'hunt-seed.js'),
    from: ".update(seedLabel(instanceId, domain, i), 'utf8')", to: ".update(seedLabel(instanceId, domain, 0), 'utf8')" },
  { arm: 'SEED', name: 'an unseeded swing runs on a zero seed', file: 'src/core/combat-sim.js',
    from: "  if (typeof f !== 'function') throw new Error('simulateHuntInstance: a hunt needs ctx.seed(domain, index) — refusing an unseeded swing');",
    to: "  if (typeof f !== 'function') return 0;" },
  { arm: 'ONE-PATH', name: 'a press path returns to the settle', file: join(FN, 'hunt-settle.js'),
    from: '    cover: (h.cover && typeof h.cover === \'object\') ? h.cover : {},', to: '    cover: (h.cover && typeof h.cover === \'object\') ? h.cover : {},\n    presses: h.presses || [],' },
  { arm: 'MAXHP', name: 'a Level-up never raises max HP', file: 'src/core/member.js',
    from: '      if (charLevelFromXp(state.levelXp) > lv0) applyVitals(state, equipment, items);', to: '' },
  { arm: 'MAXHP', name: 'max HP is not raise-only (a vitals read may lower it)', file: 'src/core/member.js',
    from: '  state.playerMaxHp = Math.max(state.playerMaxHp || 0, v.maxHp);', to: '  state.playerMaxHp = v.maxHp - 1;' },
  { arm: 'ECON-1', name: 'the T1 store drink back at the heal\'s 15 g a point (72 mana for 1080 g): a fresh melee hero ends gold_out', file: 'src/data/supply-basics.js',
    from: "const mana = (id, n, partner, restores) => Object.freeze({ id, kind: 'mana', n, partner, mana: restores, price: restorePrice(partner, restores, 'mana') });", to: "const mana = (id, n, partner, restores) => Object.freeze({ id, kind: 'mana', n, partner, mana: restores, price: partner === 'turnip_juice' ? 1080 : restorePrice(partner, restores, 'mana') });" },
  { arm: 'WEAKNESS', name: 'a basic swing is priced on the neutral snapshot (no bane, no evasion)', file: 'src/core/hunt/damage.js',
    from: "  const vs = h && isMonster(t) && typeof h.rollsVs === 'function' ? h.rollsVs(rowOf(inst, t.kind), t.kind) : null;",
    to: "  const vs = null;" },
  { arm: 'WEAKNESS', name: 'the settle hands the swing no per-monster rolls', file: 'src/core/combat-sim.js',
    from: ' range: m.hero.range, rollsVs: m.rollsVs,', to: ' range: m.hero.range,' },
  { arm: 'WEAKNESS', name: 'the matched weapon pays nothing', file: 'src/core/hunt/damage.js',
    from: 'isMonster(target) && source.weaponType ? bared(target, typePmOf(rowOf(inst, target.kind), source.weaponType)) : 1000);', to: 'isMonster(target) && source.weaponType ? 1000 : 1000);' },
  { arm: 'CRIT', name: 'a hero blow never crits', file: 'src/core/hunt/damage.js',
    from: '    vs ? Number(vs.critChance) || 0 : 0, undefined, undefined, act);', to: '    0, undefined, undefined, act);' },
  { arm: 'CRIT', name: 'critical hits are journalled again', file: join(FN, 'accrue-hunt.js'),
    from: "  stat('deaths', stats.deaths);\n", to: "  stat('deaths', stats.deaths);\n  stat('crits', 7);\n" },
  { arm: 'EVENT-IDS', name: 'an event id counts across the whole window', file: 'src/core/hunt-track.js',
    from: '    const k = seen.get(at) || 0;', to: '    const k = seen.size;' },
  { arm: 'STAMINA-RULE', name: 'a swing does not drain the pool', file: 'src/core/action-rules.js',
    from: '  if (hunting) return Math.max(0, v - d);', to: '  if (hunting) return v;' },
  { arm: 'STAMINA-RULE', name: 'an empty pool ends nothing', file: 'src/core/action-rules.js',
    from: "  stamina: (hs) => hs.staminaMs !== null && hs.staminaMs !== undefined && !(Number(hs.staminaMs) > 0),", to: '  stamina: () => false,' },
  { arm: 'STAMINA-RULE', name: 'resting lowers a pool above the cap (a lapse eats banked stamina)', file: 'src/core/action-rules.js',
    from: '  return Math.max(v, Math.min(Math.floor(Number(maxMs) || 0), v + d));', to: '  return Math.min(Math.floor(Number(maxMs) || 0), v + d);' },
  { arm: 'STAMINA', name: '[C2 reads no pool] the settle reads no pool', file: join(FN, 'hunt-settle.js'),
    from: '    staminaMs: num(h.stamina_ms),', to: '    staminaMs: null,' },
  { arm: 'SUPPLY-RULE', name: '[C2 shop never buys] the store never sells', file: 'src/core/action-rules.js',
    from: "    return canAfford(hs, b.price) ? { id: want, source: 'store', price: hs.free === true ? 0 : b.price } : { why: 'gold_short', id: want };", to: "    return { why: 'none' };" },
  { arm: 'SUPPLY-RULE', name: '[C2 shop heal by partner] a store food restores its crafted partner\'s amount', file: 'src/core/action-rules.js',
    from: "    return b ? Math.max(0, int(b.kind === 'mana' ? b.mana : b.heals, 0)) : 0;", to: "    return b ? (CONSUMABLES[b.partner] ? CONSUMABLES[b.partner].amount : 0) : 0;" },
  { arm: 'SUPPLY-RULE', name: '[C2 DEEPWATERS-S2] an own food restores one less than its item', file: 'src/core/action-rules.js',
    from: "  return c && c.source === 'own' ? c.amount : 0;", to: "  return c && c.source === 'own' ? c.amount - 1 : 0;" },
  { arm: 'SUPPLY-RULE', name: 'the store is open under the hero\'s end', file: 'src/core/action-rules.js',
    from: "  return !!hs && (hs.free === true || hs.supplySource === 'store' || hs.onEmpty === 'switch');", to: '  return !!hs;' },
  { arm: 'SUPPLY-RULE', name: 'the default goes back to end (a hunt stops for lack of stock)', file: 'src/data/hunt-sessions.js',
    from: "export const ON_EMPTY = Object.freeze({ modes: Object.freeze(['switch', 'end']), default: 'switch' });",
    to: "export const ON_EMPTY = Object.freeze({ modes: Object.freeze(['switch', 'end']), default: 'end' });" },
  { arm: 'SUPPLY-RULE', name: '[C2 dry purse] a purse short of the price buys anyway', file: 'src/core/action-rules.js',
    from: '  return hs.free === true || Math.max(0, int(hs.purse, 0)) + coverValue(hs) - floorOf(hs) >= price;', to: '  return true;' },
  { arm: 'SUPPLY-RULE', name: '[C2 floor] the floor is ignored', file: 'src/core/action-rules.js',
    from: 'export function floorOf(hs) { return Math.max(0, int(hs && hs.goldFloor, GOLD_FLOOR.default)); }', to: 'export function floorOf() { return 0; }' },
  { arm: 'SUPPLY-RULE', name: '[C2 cover dearest first] sell-to-cover sells the dearest loot first', file: 'src/core/action-rules.js',
    from: '    .sort((a, b) => (hs.cover[a].unit - hs.cover[b].unit) || (a < b ? -1 : 1));', to: '    .sort((a, b) => (hs.cover[b].unit - hs.cover[a].unit) || (a < b ? -1 : 1));' },
  { arm: 'SUPPLY-RULE', name: '[C2 cover bones] sell-to-cover sells any common drop again', file: 'src/data/hunt-sessions.js',
    from: '  return item.junk === true;', to: '  return true;' },
  { arm: 'SUPPLY-RULE', name: '[C2 kill coins] kill coins never reach the purse', file: 'src/core/member.js',
    from: '      hs.purse = Math.max(0, Math.floor(Number(hs.purse) || 0)) + g;', to: '' },
  { arm: 'SUPPLY-RULE', name: '[C2 own first] a store-sourced hero skips its own stack', file: 'src/core/action-rules.js',
    from: "  if (c && c.source === 'own') return leftOf(hs, want) > 0", to: "  if (c && c.source === 'own' && !storeAllowed(hs)) return leftOf(hs, want) > 0" },
  { arm: 'SUPPLY-RULE', name: 'an unaffordable drink ends the hunt gold_out', file: 'src/core/hunt/consumables.js',
    from: "if (w.why === 'gold_short') { if (w.kind === 'food') starved = true; return { why: 'gold_short' }; }", to: "if (w.why === 'gold_short') { starved = true; return { why: 'gold_short' }; }" },
  { arm: 'SPLIT', name: 'the remainder of a split is lost', file: 'src/core/party-split.js',
    from: '  for (let i = 0; i < t - each * k; i++) out[(from + i) % k] += 1;', to: '' },
  { arm: 'SPLIT', name: 'the whole remainder goes to the first hero again', file: 'src/core/hunt-rewards.js',
    from: 'present.length, (Number(monId) || 0) + (Number(world.swing) || 0));', to: 'present.length, 0);' },
  { arm: 'SPLIT', name: 'every item goes to the first hero', file: 'src/core/party-split.js',
    from: '  return (((o + Math.floor(Number(k))) % m) + m) % m;', to: '  return 0;' },
  { arm: 'SPLIT', name: 'a rare goes round-robin like a common (no rare roll)', file: 'src/core/hunt-rewards.js',
    from: '    if (ev.rare && present.length > 1) {', to: '    if (false) {' },
  { arm: 'SPLIT', name: 'a winner may win again before everyone has', file: 'src/core/party-split.js',
    from: '  if (ids.every((id) => had.includes(id))) had = [];', to: '  had = [];' },
  { arm: 'SPLIT', name: 'a tie goes to the lowest unit (no re-roll)', file: 'src/core/party-split.js',
    from: '      if (tied.length === 1 || round + 1 >= maxRounds) { winner = tied[0]; break; }', to: '      { winner = tied[0]; break; }' },
  { arm: 'SPLIT', name: 'the rotation is not carried across a settle cut', file: 'src/core/party-split.js',
    from: "world: Object.freeze([['rareWon', 'json']])", to: 'world: Object.freeze([])' },
  { arm: 'RARE-DROP', name: 'a rare drop is never a world event (no alert, no float)', file: 'src/core/hunt-rewards.js',
    from: "    if (typeof ctx.emit === 'function') ctx.emit(makeEvent('rare_drop',", to: "    if (false) ctx.emit(makeEvent('rare_drop'," },
  { arm: 'RARE-DROP', name: 'the session never journals a rare drop (no hint)', file: join(FN, 'accrue-hunt.js'),
    from: "    else if (e.type === 'rare_drop' && e.item) hints.rare_drop.push(", to: "    else if (false) hints.rare_drop.push(" },
  { arm: 'SPLIT', name: 'only the killer counts the kill', file: 'src/core/hunt-rewards.js',
    from: '  if (!(row0.worldBoss && row0.add)) for (const m of present) countKill(m, kind, !pay || pay.bestiary);', to: '  if (!(row0.worldBoss && row0.add)) countKill(lead, kind, !pay || pay.bestiary);' },
  { arm: 'DEATH', name: 'a death does not end the hunt', file: 'src/core/action-rules.js',
    from: '  died: (hs) => hs.died === true,', to: '  died: () => false,' },
  { arm: 'DEATH', name: 'a dead hero walks home at 0 HP', file: 'src/core/combat-sim.js',
    from: '  m.state.playerHp = m.state.playerMaxHp;\n', to: '' },
  /* The pre-2026-10-29 end, restored (Pellow at 135/160): only a death sent the hero home whole. hr_hunt_close also
     writes max HP since 2027-02-11-forfeit-home-whole.sql, so that write is off for this mutant (`dbOff`): the engine's
     own end must still bring the hero home whole. FORFEIT-HOME-WHOLE proves the close's write alone. */
  { arm: 'HOME-WHOLE', name: 'an end other than a death walks home with the HP it had', file: 'src/core/combat-sim.js',
    from: '  m.state.playerHp = m.state.playerMaxHp;\n',
    to: '  const u = world && m.unitId !== null ? world.units.find((x) => x.id === m.unitId) : null;\n  if (u) m.state.playerHp = u.alive ? u.hp : m.state.playerMaxHp;\n',
    dbOff: { fn: 'public.hr_hunt_close(uuid,text,timestamp with time zone,boolean)',
      find: "       set hp = (public.hr_vitals_of(v_s.user_id, v_s.slot) ->> 'max_hp')::int\n", replace: '       set hp = hp\n' } },
  { arm: 'DEATH', name: 'a death row carries a recovery clock again', file: join(FN, 'accrue-hunt.js'),
    from: '      monster: String(d.monster || \'\'),\n      deaths_lifetime:', to: '      monster: String(d.monster || \'\'),\n      recovery_ms: 60000,\n      deaths_lifetime:' },
  /* Run 41149723847: the day row keyed by the window's end, the instant only the viewed path shares with the death. */
  { arm: 'BOTH-PATH-MIDNIGHT', name: 'a death is filed under the day its window closes in', file: join(FN, 'accrue-hunt.js'),
    from: '    const day = utcDayKey(d.atMs);', to: '    const day = utcDayKey(toMs);' },
  { arm: 'BOTH-PATH-MIDNIGHT', name: 'the death row states the count of a day the settle read', file: join(FN, 'accrue-hunt.js'),
    from: '      monster: String(d.monster || \'\'),\n      deaths_lifetime:', to: '      monster: String(d.monster || \'\'),\n      deaths_today: 1,\n      deaths_lifetime:' },
  { arm: 'BOTH-PATH-MIDNIGHT', name: 'stats.deaths and the day row disagree', file: join(FN, 'accrue-hunt.js'),
    from: "  stat('deaths', stats.deaths);", to: "  stat('deaths', (stats.deaths || 0) * 2);" },
  { arm: 'BOTH-PATH-MIDNIGHT', name: 'a death with no deathLog row', file: 'src/core/combat-sim.js',
    from: '  out.deathLog.push({ atMs: f.atMs, monster: f.monster, xpLost });\n', to: '' },
  { arm: 'DEATH', name: 'a death costs nothing', file: 'src/core/combat-sim.js',
    from: '  const xpLost = deathXpLoss(m.state, share);', to: '  const xpLost = {};' },
  { arm: 'DEATH', name: 'a dead hero gets back up (the hunt goes on)', file: 'src/core/hunt/pull-cycle.js',
    from: "    return;\n  }\n  u.spot = null;", to: "    return;\n  }\n  u.alive = true; u.hp = 1; u.spot = null;" },
  /* lane/bag-full-party (ENDS_ALONE): a death sends only that hero home outside a boss room. Retired with it: "a death is named only at
     the boundary" and "a later end at the same boundary renames the cascade", both equivalent outside a room now (a death names no
     cascade there, and every other trigger names the same end, party_member_left); a room's deaths are tests/boss-call.mjs BC-DEATH's. */
  { arm: 'PARTY-DEATH', name: 'a death sends the party home (the rule before lane/bag-full-party)', file: 'src/data/hunt-sessions.js',
    from: "export const ENDS_ALONE = Object.freeze(['bag_full', 'died']);", to: "export const ENDS_ALONE = Object.freeze(['bag_full']);" },
  { arm: 'PARTY-LEAVE-DEATH', name: '[leave together] a death sends the ticked survivor home', file: 'src/data/hunt-sessions.js',
    from: "export const ENDS_ALONE = Object.freeze(['bag_full', 'died']);", to: "export const ENDS_ALONE = Object.freeze(['bag_full']);" },
  { arm: 'PARTY-LEAVE-DIED', name: '[party rule] a death sends the party home under All come home', file: 'src/data/hunt-sessions.js',
    from: "export const ENDS_ALONE = Object.freeze(['bag_full', 'died']);", to: "export const ENDS_ALONE = Object.freeze(['bag_full']);" },
  /* WHEN A HERO DIES OR FILLS ITS BAG (1913-party-fall-together.sql): each half of the second line goes red on its own defect */
  { arm: 'PARTY-FALL-RULE', name: '[fall together] a death goes by the stamina line', file: 'src/core/combat-sim.js',
    from: "ENDS_ALONE.includes(why) ? 'fallTogether' : 'leaveTogether'", to: "'leaveTogether'" },
  { arm: 'PARTY-FALL-RULE', name: '[fall together] the swing that kills names the others before their own ends are read', file: 'src/core/combat-sim.js',
    from: "        if (room) cascadeFrom(m, 'died'", to: "        cascadeFrom(m, 'died'" },
  { arm: 'PARTY-FALL-RULE', name: '[fall together] the assembled hero drops the line', file: 'src/core/member.js',
    from: '        fallTogether: h.fallTogether === true,\n', to: '' },
  { arm: 'PARTY-FALL', name: '[fall together] the settle never reads the line', file: join(FN, 'hunt-settle.js'),
    from: '    _fallTogether: m.fall_together === true,', to: '    _fallTogether: false,' },
  /* LEAVE TOGETHER (Tyler 2026-10-22): each rule of the box goes red on its own defect. */
  { arm: 'PARTY-LEAVE-RULE', name: '[leave together] the cascade reaches an unticked hero', file: 'src/core/combat-sim.js',
    from: "    if (o.hero && o.hero[rule] === true) o.hs.partyEnd = why === 'died' ? 'died' : 'left';",
    to: "    o.hs.partyEnd = why === 'died' ? 'died' : 'left';" },
  { arm: 'PARTY-LEAVE-RULE', name: '[leave together] a member\'s own end at a boundary sends nobody home (only a death does)', file: 'src/core/combat-sim.js',
    from: '    for (const [m, why] of own) cascadeFrom(m, why, members, own, atMs);\n', to: '' },
  /* A LEAVE PULLS OUT ONLY ITS HERO (lane/leave-one-hero, LEAVES_ALONE): the rule before it, in the data and in the engine, on each path */
  { arm: 'PARTY-LEAVE-RULE', name: '[leave one hero] a Leave sends the ticked party home (LEAVES_ALONE without left)', file: 'src/data/hunt-sessions.js',
    from: "export const LEAVES_ALONE = Object.freeze(['left', 'changed']);", to: "export const LEAVES_ALONE = Object.freeze(['changed']);" },
  { arm: 'LEAVE-VIEWED', name: '[leave one hero] viewed: a Leave sends the party home (LEAVES_ALONE without left)', file: 'src/data/hunt-sessions.js',
    from: "export const LEAVES_ALONE = Object.freeze(['left', 'changed']);", to: "export const LEAVES_ALONE = Object.freeze(['changed']);" },
  { arm: 'LEAVE-CLOSED', name: '[leave one hero] closed: a Leave sends the party home (LEAVES_ALONE without left)', file: 'src/data/hunt-sessions.js',
    from: "export const LEAVES_ALONE = Object.freeze(['left', 'changed']);", to: "export const LEAVES_ALONE = Object.freeze(['changed']);" },
  { arm: 'PARTY-LEAVE-RULE', name: '[leave one hero] the cascade never asks LEAVES_ALONE', file: 'src/core/combat-sim.js',
    from: '  if (!why || CASCADE.includes(why) || LEAVES_ALONE.includes(why) || m.hs.kicked === true', to: '  if (!why || CASCADE.includes(why) || m.hs.kicked === true' },
  { arm: 'LEAVE-CLOSED', name: '[leave one hero] closed: the cascade never asks LEAVES_ALONE', file: 'src/core/combat-sim.js',
    from: '  if (!why || CASCADE.includes(why) || LEAVES_ALONE.includes(why) || m.hs.kicked === true', to: '  if (!why || CASCADE.includes(why) || m.hs.kicked === true' },
  { arm: 'PARTY-LEAVE-RULE', name: '[leave together] the cascade is decided in key order (a hero keyed before the leaver hunts one more swing)', file: 'src/core/combat-sim.js',
    from: '    for (const [m, why] of own) cascadeFrom(m, why, members, own, atMs);\n    // (1) Each member at this boundary: the end checks, then a paid interval.\n    const here = [];\n    for (const m of members) {\n      if (m.left || m.hs.nextSwingAtMs > atMs) continue;\n      const why = endReasonAt(m.hs, atMs);\n      if (why) { endMember(m, why, atMs, world, out.get(m.key), stood); continue; }',
    to: '    const here = [];\n    for (const m of members) {\n      if (m.left || m.hs.nextSwingAtMs > atMs) continue;\n      const why = endReasonAt(m.hs, atMs);\n      if (why) { endMember(m, why, atMs, world, out.get(m.key), stood); cascadeFrom(m, why, members, own, atMs); continue; }' },
  { arm: 'PARTY-LEAVE-RULE', name: '[leave together] a hero with its own end at the boundary is renamed by the cascade', file: 'src/core/combat-sim.js',
    from: ' || o.hs.partyEnd || (own && own.has(o))) continue;', to: ' || o.hs.partyEnd) continue;' },
  { arm: 'PARTY-LEAVE-RULE', name: '[leave together] a window\'s stamp renames a hero whose own end holds at its next boundary (nightly 2026-11-19)', file: 'src/core/combat-sim.js',
    from: '  for (const [m, why] of stamped) cascadeFrom(m, why, members, ownNext, m.hs.nextSwingAtMs);', to: '  for (const [m, why] of stamped) cascadeFrom(m, why, members, stamped, m.hs.nextSwingAtMs);' },
  { arm: 'PARTY-LEAVE-RULE', name: '[leave together] the assembled hero drops its box', file: 'src/core/member.js',
    from: '        leaveTogether: h.leaveTogether === true,\n', to: '' },
  { arm: 'PARTY-LEAVE-RULE', name: '[leave together] a read with no box is on (the deploy-order fuse)', file: 'src/core/hunt-spawn.js',
    from: '    leaveTogether: o.leaveTogether === true,', to: '    leaveTogether: o.leaveTogether !== false,' },
  { arm: 'PARTY-LEAVE-DEATH', name: '[leave together] a death sends home an unticked survivor (one death ends everyone again)', file: 'src/core/combat-sim.js',
    from: "        if (room) cascadeFrom(m, 'died', members, null, m.hs.nextSwingAtMs);",
    to: "        for (const other of members) if (other !== m && !other.left && !other.hs.died) other.hs.partyEnd = 'died';" },
  { arm: 'PARTY-LEAVE', name: '[leave together] the settle never reads the box', file: join(FN, 'hunt-settle.js'),
    from: '    _leaveTogether: m.leave_together === true,', to: '    _leaveTogether: false,' },
  /* A KICK SENDS NOBODY HOME (Coordinator ruling 2026-10-23); a ticked hero arriving with the end goes home (the walk-in gap). */
  { arm: 'PARTY-LEAVE-RULE', name: '[leave together] a kicked member’s end sends the ticked home', file: 'src/core/combat-sim.js',
    from: ' || LEAVES_ALONE.includes(why) || m.hs.kicked === true) return;', to: ' || LEAVES_ALONE.includes(why)) return;' },
  { arm: 'PARTY-LEAVE-RULE', name: '[leave together] the session drops the kick', file: 'src/core/action-rules.js',
    from: '    kicked: s.kicked === true,', to: '    kicked: false,' },
  { arm: 'PARTY-LEAVE-KICK', name: '[leave together] the settle never reads the kick', file: join(FN, 'hunt-settle.js'),
    from: 'kicked: m.kicked === true },', to: 'kicked: false },' },
  { arm: 'PARTY-LEAVE-RULE', name: '[leave together] a hero arriving with the end hunts on (the walk-in gap)', file: 'src/core/combat-sim.js',
    from: '    if (o.unitId === null && !(o.hs.nextSwingAtMs <= at)) continue;', to: '    if (o.unitId === null) continue;' },
  { arm: 'PARTY-LEAVE-RULE', name: '[leave together] a hero still on the road is flagged (a flag the window cut decides)', file: 'src/core/combat-sim.js',
    from: '    if (o.unitId === null && !(o.hs.nextSwingAtMs <= at)) continue;\n', to: '' },
  { arm: 'PARTY-LEAVE-RULE', name: '[leave together] a flagged walker is left unended when the window stops', file: 'src/core/combat-sim.js',
    from: '    if (m.left || !(stamped.has(m) || m.hs.partyEnd)) continue;', to: '    if (m.left || m.unitId === null || !(stamped.has(m) || m.hs.partyEnd)) continue;' },
  { arm: 'QUIVER', name: '[C2 ammoGuard] a shot is loosed but its arrow is never taken from the bag', file: 'src/core/hunt/abilities.js',
    from: '    if (!takeLine(h.hs, l, sc.atMs)) { h.hs.goldOut = true; return false; }\n    return l;', to: '    return l;' },
  { arm: 'RUNE-LADDER', name: '[rune ladder] the engine casts a store rune with no level gate', file: 'src/core/hunt/abilities.js',
    from: "  if (version && lv < versionLevel(version, abilitySkill(row))) return { why: 'level', short: false };\n", to: "" },
  { arm: 'RUNE-LADDER', name: '[rune ladder] the engine charges every store rune Plain (the row named is not the row bought)', file: 'src/core/hunt/abilities.js',
    from: "  const s = version ? storeLine(h.hs, b.partner, store) : { why: 'none' };", to: "  const s = version ? storeLine(h.hs, row.rune, 'plain_fire_rune') : { why: 'none' };" },
  { arm: 'RUNE-SUPPLY', name: '[rune supply] the proposal\'s runes_out end names no spell (the server cannot re-prove it)', file: join(FN, 'accrue-hunt.js'),
    from: "      ...(hs.endedReason === 'runes_out' && typeof hs.runesOut === 'string' ? { ability: hs.runesOut } : {}) } : null,", to: "      } : null," },
  { arm: 'RUNE-SUPPLY', name: '[rune supply] the engine spends every rune of the family, ticked or not', file: 'src/core/hunt/abilities.js',
    from: "  for (const id of sup.own) {", to: "  for (const id of sup.runes) {" },
  { arm: 'NO-FIGHT', name: 'the no_fight end never fires', file: 'src/core/action-rules.js',
    from: '  no_fight: (hs, t) => Number.isInteger(hs.fightAtMs) && t - Math.max(hs.fightAtMs, Number(hs.huntFromMs) || 0) >= NO_FIGHT_END_MIN * 60000,', to: '  no_fight: () => false,' },
  { arm: 'QUIVER', name: 'the free rung is spent like a paid one', file: 'src/core/hunt/abilities.js',
    from: "    if (l.source === 'own' && ammoPerShot(itemRow(h, l.id)) === 0) return l;\n", to: '' },
  { arm: 'QUIVER', name: 'a ranged basic swings without a shot', file: 'src/core/hunt/damage.js',
    from: '    const paid = cost ? payBasic(inst, u, cost, sc) : true;', to: '    const paid = true;' },
  { arm: 'QUIVER', name: '[C2 skipFoodDebit] a carried use is not debited', file: 'src/core/action-rules.js',
    from: '  l.left = int(l.left, 0) - 1;', to: '  l.left = int(l.left, 0);' },
  { arm: 'WORLD-BOUND', name: 'the world bound is lifted', file: 'src/data/hunt-tuning.js',
    from: '  worldMaxBytes: 32768,', to: '  worldMaxBytes: 32768000,' },
  { arm: 'FENCE', name: 'the engine prices a hunter on the old path', file: join(FN, 'accrual.js'),
    from: '  if (inp.huntOpen === true) return { accrued: false, reason: SKIP.HUNT_OPEN };', to: '' },
  { arm: 'DEATHXP-RULE', name: 'the old never-de-level floor is put back (a death stops at the Level\'s start)', file: 'src/core/action-rules.js',
    from: 'export function levelDeathLoss(levelXp, fraction = DEATH_XP_LOSS) {',
    to: "import { charLevelFromXp as zzL, charXpForLevel as zzC } from './xp.js';\n"
      + 'export function levelDeathLoss(levelXp, fraction = DEATH_XP_LOSS) {\n'
      + '  { const zx = Math.max(0, Math.floor(Number(levelXp) || 0)); if (!(Number(fraction) > 0)) return 0; return Math.max(0, Math.min(Math.floor(zx * Number(fraction)), zx - zzC(zzL(zx)))); }' },
  { arm: 'DEATHXP-RULE', name: 'the share is still the old 2%', file: 'src/core/action-rules.js',
    from: '  const share = Math.min(Math.floor(x * f), x);', to: '  const share = Math.min(Math.floor(x * 0.02), x);' },
  { arm: 'DEATHXP-RULE', name: 'a death takes more than the whole total (below Level 1)', file: 'src/core/action-rules.js',
    from: '  return Math.max(0, Math.min(share, hours));', to: '  return Math.max(0, Math.floor(x * f) + 1);' },
  /* lane/level-costs: the hours rule (hunt-sessions.js DEATH_HOURS) is what a death past Level 60 costs */
  { arm: 'DEATHXP-RULE', name: '[level-costs] the hours rule is dropped (a Level 200 death costs the whole share again)', file: 'src/core/action-rules.js',
    from: '  return Math.max(0, Math.min(share, hours));', to: '  return Math.max(0, share);' },
  { arm: 'DEATHXP-RULE', name: '[level-costs] the hours are read at Level 1, not the hero\'s Level', file: 'src/core/action-rules.js',
    from: '* levelHourXp(charLevelFromXp(x)));', to: '* levelHourXp(1));' },
  { arm: 'DEATHXP', name: 'a death prices nothing', file: 'src/core/combat-sim.js',
    from: '  const xpLost = deathXpLoss(m.state, share);', to: '  const xpLost = {};' },
  { arm: 'DEATHXP-BLESS', name: '[level-costs] the data\'s cut moves and the server\'s row does not', file: 'src/data/blessings.js',
    from: '  cutPm: 500,', to: '  cutPm: 750,' },
  { arm: 'END', name: 'a death ends nothing (the hunt runs on to another end)', file: 'src/core/action-rules.js',
    from: '  died: (hs) => hs.died === true,', to: '  died: () => false,' },
  { arm: 'END', name: '[C2 dry heal line] a dry essential heal line under end ends nothing', file: 'src/core/action-rules.js',
    from: "  heals_out: (hs) => essentialOut(hs, 'heal'),", to: '  heals_out: () => false,' },
  { arm: 'TICK-1', name: '[combat-parity relabelSeed] each window re-labels its swings from zero', file: 'src/core/combat-sim.js',
    from: "rng: createRng(seedOf(ctx, 's', sw))", to: "rng: createRng(seedOf(ctx, 's', swings))" },
  { arm: 'TICK-1', name: '[combat-parity shiftWindow] the member clock is read one second late', file: join(FN, 'hunt-settle.js'),
    from: '    nextSwingAtMs: num(h.next_swing_at_ms),', to: '    nextSwingAtMs: num(h.next_swing_at_ms) + 1000,' },
  { arm: 'TICK-1', name: '[world-tick-parity P5 rewind] the settle re-simulates the last swing', file: join(FN, 'hunt-settle.js'),
    from: '    instance: { id: String(inst.id), nextSwingAtMs: Number(inst.next_swing_at_ms), world: inst.world || null,',
    to: '    instance: { id: String(inst.id), nextSwingAtMs: Number(inst.next_swing_at_ms) - 2000, world: inst.world || null,' },
  { arm: 'TICK-1', name: '[C2 knocked-out foe carried] the world is not carried across a settle', file: join(FN, 'hunt-settle.js'),
    from: '    instance: { id: String(inst.id), nextSwingAtMs: Number(inst.next_swing_at_ms), world: inst.world || null,',
    to: '    instance: { id: String(inst.id), nextSwingAtMs: Number(inst.next_swing_at_ms), world: null,' },
  { arm: 'PARTY-RESTART', name: 'the fresh world of a restarted instance counts from swing 0', file: join(FN, 'hunt-settle.js'),
    from: '      worldSwing: Number(inst.world_swing) || 0 },', to: '      worldSwing: 0 },' },
  { arm: 'PARTY-KICK', name: 'a hero with no member stays in the world', file: 'src/core/combat-sim.js',
    from: "    for (const u of world.units.slice()) if (isHero(u) && !owned.has(u.id)) leaveHero(world, u.id);", to: '' },
  /* (lane/signatures-batch-4) the fall-back save, on both doors */
  { arm: 'BOTH-PATH-SAVE', name: 'a worn Cloak saves no death', file: 'src/core/hunt/damage.js',
    from: '  const saved = r.killed && isHero(target) && saversOf(inst).length ? saveFall(inst, sc, target, r) : null;', to: '  const saved = null;' },
  { arm: 'BOTH-PATH', name: 'the death hint is dropped (the death event lands on whichever window edge settled it)', file: join(FN, 'accrue-hunt.js'),
    from: "    else if (e.type === 'death') hints.death.push(Math.floor(e.atMs));", to: "    else if (e.type === 'death') hints.death.length = 0;" },
  { arm: 'PARITY', name: '[combat-parity wallclock] the tick door ends its window on a wall-clock grid', file: join(FN, 'hunt-settle.js'),
    from: "  const endMs = Number.isFinite(Number(o.atMs)) ? Math.min(nowMs, Math.floor(Number(o.atMs))) : nowMs;",
    to: "  const endMs = Number.isFinite(Number(o.atMs)) ? Math.min(nowMs, Math.floor(Number(o.atMs))) : (mode === 'tick' ? nowMs - (nowMs % 90000) : nowMs);" },
  { arm: 'PARITY', name: '[combat-parity C2 read-dropped] the tick door builds its heroes without their options', file: join(FN, 'hunt-settle.js'),
    from: '    m.hero = heroOf(m);',
    to: "    m.hero = heroOf(mode === 'tick' ? { ...m, _options: {} } : m);" },
  { arm: 'SETTINGS', name: 'the stored options never reach the unit', file: 'src/core/combat-sim.js',
    from: ' u.stance = s.stance;', to: '' },
  { arm: 'PARTY-ROSTER', name: '[KNOWN-F1] the party defaults read every member the read handed in, not the party standing', file: 'src/core/combat-sim.js',
    from: '    const roles = rolesOf(inWorld(members)), round = roundPmAt(ctx, members, atMs);', to: '    const roles = rolesOf(members), round = roundPmAt(ctx, members, atMs);' },
  { arm: 'OWN', name: '[probe-bar noAutoEat] the hero never eats', file: 'src/core/hunt/consumables.js',
    from: '    if (got) use(inst, u, hero, got.pick.kind, got.pick.line, sc, got);', to: '    if (false) use(inst, u, hero, got.pick.kind, got.pick.line, sc, got);' },
  { arm: 'REPORT', name: 'the settle proposes none of the tally\'s report counters', file: join(FN, 'accrue-hunt.js'),
    from: 'report: reportProposal(t.report, ', to: 'report: reportProposal(null, ' },
  { arm: 'REPORT', name: 'the bar as played is never sent', file: join(FN, 'accrue-hunt.js'),
    from: 'barPlayedOf(hero ? hero.slots : null)', to: 'barPlayedOf(null)' },
  { arm: 'ANALYZER', name: 'the analyzer tally is never proposed', file: join(FN, 'accrue-hunt.js'),
    from: "      analyzer: displayOnly(faults, s.mi.key, 'analyzer', () => analyzerOf(tally, unit, s)) };", to: '      analyzer: null };' },
  { arm: 'SLOT', name: '[edge-tick-gate M17] the settle reads slot 0\'s perks for every slot', file: join(FN, 'hunt-settle.js'),
    from: '  for (const m of r.members) members.push(memberInput(m, inst, perksOf(read.perks, m.user, m.slot)));', to: '  for (const m of r.members) members.push(memberInput(m, inst, perksOf(read.perks, m.user, 0)));' },
  { arm: 'TICK-0', name: 'the world tick drops its hunt cohort', file: join(FN, 'tick.js'),
    from: '  if (body.hunts.length) {', to: '  if (false) {' },
  { arm: 'BESTIARY', name: '[bestiary-parity] the settle reads hr_bestiary_of and a ladder prices the hunt again', file: join(FN, 'hunt-settle.js'),
    from: '  for (const m of r.members) members.push(memberInput(m, inst, perksOf(read.perks, m.user, m.slot)));',
    to: "  for (const m of r.members) {\n    const mi = memberInput(m, inst, perksOf(read.perks, m.user, m.slot));\n    const [bk] = await exec(\"select coalesce(sum(value), 0)::bigint as n from public.player_progress where user_id = $1 and slot = $2 and kind = 'stat' and key like 'ev:kill_monster:%'\", [m.user, m.slot]);\n    if (Number(bk && bk.n) > 0) mi.skills = { ...mi.skills, melee: (Number(mi.skills.melee) || 0) * 4 };\n    members.push(mi);\n  }" },
  { arm: 'HOLD-SEAT', name: 'the settle drops the party hold seat (lane/b-tank-choice)', file: join(FN, 'hunt-settle.js'),
    from: '    _hold: Number.isInteger(inst.hold_seat) ? inst.hold_seat : null,\n', to: '    _hold: null,\n' },
  { arm: 'HOLD-SEAT', name: 'every hero carries the hold seat, not only the leader', file: 'src/core/hunt-spawn.js',
    from: 'hold: o.lead === true && Number.isInteger(o.hold) && o.hold >= 0 ? o.hold : null,', to: 'hold: Number.isInteger(o.hold) && o.hold >= 0 ? o.hold : null,' },
  /* SETTLE-COST (2027-02-02-settle-cost.sql) */
  { arm: 'TICK-ONE-READ', name: '[settle-cost] the tick re-reads every member of an instance it just settled', file: join(FN, 'tick.js'),
    from: "      if (covered.has(sel.userId + ':' + sel.slot)) {", to: "      if (false && covered.has(sel.userId + ':' + sel.slot)) {" },
  { arm: 'TICK-ONE-READ', name: '[settle-cost] a slice the span cap cut short covers nobody (a lagging party takes a slice per member a body)', file: join(FN, 'hunt-settle.js'),
    from: '    covers: replayed ? null :', to: '    covers: (replayed || plan.toMs - plan.fromMs >= HUNT_SETTLE_SPAN_MS) ? null :' },
  { arm: 'TICK-ONE-READ', name: '[settle-cost] the read builds the caller\'s envelope again', file: join(FN, 'hunt-settle.js'),
    from: "         ${storeOnce('r.inst')} as inst,\n",
    to: "         ${storeOnce('r.inst')} as inst,\n         case when r.allowed then public.hr_state_of($1::uuid, $2::int) end as state,\n" },
  { arm: 'LEAVE-FLOOR', name: '[stall] a pending leave settles every ask (no start point until it lands)', file: join(FN, 'hunt-settle.js'),
    from: '  const come = (at) => at !== null && at !== undefined && Number(at) <= nowMs;', to: '  const come = (at) => at !== null && at !== undefined;' },
  { arm: 'LEAVE-FLOOR', name: '[stall] a leave that is due waits out the floor', file: join(FN, 'hunt-settle.js'),
    from: 'members.some((m) => come(m.session.leave_at_ms) || come(m.session.change_at_ms));', to: 'members.some((m) => come(m.session.change_at_ms));' },
  { arm: 'LEAVE-FLOOR', name: '[stall] an ask of an instance settled past now gets no start point', file: join(FN, 'hunt-settle.js'),
    from: "  if (ask === 'early' && !(o.live === true && typeof inst.world === 'string')) return notDue();", to: "  if (ask === 'early') return notDue();" },
  { arm: 'LEAVE-FLOOR', name: '[stall] the floor\'s answer leaves a pending leave out of a held character', file: join(FN, 'hunt-settle.js'),
    from: '    const env = held && !pending ?', to: '    const env = held ?' },
  { arm: 'END-FLOOR', name: '[hall-end] an end on screen waits out the floor', file: join(FN, 'hunt-settle.js'),
    from: "end === true ? 'look' : 'floor';", to: "'floor';" },
  { arm: 'END-FLOOR', name: '[hall-end] every ask inside the floor looks', file: join(FN, 'hunt-settle.js'),
    from: 'end: o.end === true && o.live === true });', to: 'end: true });' },
  { arm: 'END-FLOOR', name: '[hall-end] a look from a door that is not viewed', file: join(FN, 'hunt-settle.js'),
    from: 'end: o.end === true && o.live === true });', to: 'end: o.end === true });' },
  { arm: 'END-FLOOR', name: '[hall-end] a look that found no end writes', file: join(FN, 'hunt-settle.js'),
    from: '    if (plan.look && !lookDue(p.out)) return confirmed(o, plan, p.out, peers);\n', to: '' },
  { arm: 'END-FLOOR', name: '[hall-end] a look answers the check alone, the end there or not', file: join(FN, 'hunt-settle.js'),
    from: '    if (plan.look && !lookDue(p.out))', to: '    if (plan.look)' },
  { arm: 'BOSS-SAVE', name: '[boss-save] a boss killed waits for the flush', file: join(FN, 'hunt-settle.js'),
    from: 'SAVE_NOW_EVENTS.includes(ev.type) || bossKill(ev, kindOf));', to: 'SAVE_NOW_EVENTS.includes(ev.type));' },
  { arm: 'BOSS-SAVE', name: '[boss-save] a look at a boss killed answers the check alone', file: join(FN, 'hunt-settle.js'),
    from: 'export const lookDue = (out) => endsIn(out) || ', to: 'export const lookDue = (out) => endsIn(out) && ' },
  { arm: 'BOSS-SAVE', name: '[boss-save] every kill is saved at once', file: join(FN, 'hunt-settle.js'),
    from: 'return !!m && m.boss === true; };', to: 'return !!m; };' },
  { arm: 'END-FLOOR', name: '[hall-end] the parser drops the end', file: join(FN, 'request.js'),
    from: "return c === true || c === 'end' ? c : false;", to: 'return c === true;' },
  { arm: 'END-FLOOR', name: '[hall-end] the parser takes any confirm', file: join(FN, 'request.js'),
    from: "return c === true || c === 'end' ? c : false;", to: 'return c;' },
  { arm: 'VIEWED-ENVELOPE', name: '[settle-cost] a viewed early answer carries no envelope', file: join(FN, 'hunt-settle.js'),
    from: '    if (o.project !== true) return null;\n    if (memo === undefined) {', to: '    return null;\n    if (memo === undefined) {' },
  { arm: 'VIEWED-ENVELOPE', name: '[settle-cost] the tick door reads an envelope for its early answer', file: join(FN, 'hunt-settle.js'),
    from: '    if (o.project !== true) return null;\n    if (memo === undefined) {', to: '    if (memo === undefined) {' },
  { arm: 'VIEWED-ENVELOPE', name: "[peer keys] the viewed commit names no peers' keys (LV-PULL)", file: join(FN, 'hunt-settle.js'),
    from: '  const peers = o.live === true ? huntPeerKeys(plan.inst, plan.members) : null;', to: '  const peers = null;' },
];

/* DB mutants: planted in a LIVE function body of the booted chain, the arm run, the body restored. */
const AM = 'public.hr_hunt_apply_member(uuid,uuid,integer,uuid,uuid,jsonb,jsonb,jsonb)';
const AI = 'public.hr_hunt_apply_instance(uuid,bigint,jsonb,jsonb,uuid,integer)';
const SS = 'public.hr_hunt_settle_session(uuid,integer,uuid,jsonb)';
const SR = 'public.hr_hunt_settle_refused(uuid,bigint,jsonb,jsonb)';
/* The resume, by the job's kind (2027-04-24-bench-resume.sql): hr_hunt_apply_member's step (7) is one call of HR. */
const HR = 'public.hr_hunt_resume(uuid,integer,uuid,text,bigint)';
const RP = 'public.hr_resume_plan(uuid,integer,text,text,integer)';
const AL = 'public.hr_activity_left(uuid,integer,text,text,integer)';
const BM = 'public.hr_bench_makes(uuid,integer,text)';
const LN = 'public.hr_last_activity_note()';
/* When the hunt ends (2027-04-25-hunt-itinerary.sql): the verb, the section and its job, the freeze, the deferred start and its sweep. */
const AS = 'public.hr_hunt_after_set(integer,text,text,uuid)';
const AV = 'public.hr_hunt_after_section(uuid,integer)';
const AJ = 'public.hr_hunt_after_job(uuid,integer)';
const AF = 'public.hr_hunt_after_freeze()';
const AT = 'public.hr_hunt_after_start(uuid)';
const AW = 'public.hr_hunt_after_sweep(integer)';
const DB_MUTANTS = [
  /* THE SECOND LINE (1913-party-fall-together.sql) */
  { arm: 'PARTY-FALL', name: '[fall together] an unsaid line brings everyone back', fn: 'public.hr_party_fall_together_of(uuid,integer,uuid)',
    find: 'and p.closed_at is null), false)', replace: 'and p.closed_at is null), true)' },
  { arm: 'PARTY-FALL', name: '[fall together] an ended hunt names nobody', fn: 'public.hr_hunt_view(uuid)',
    find: 'and o.ended_at <= s.ended_at and o.ended_at > s.entered_at', replace: 'and false' },
  /* AN ENDED HUNT'S PARTY FIGURES (2127-party-totals.sql) */
  { arm: 'PARTY-TOTALS', name: '[party totals] an ended hunt counts the hunts still running', fn: 'public.hr_hunt_analyzer_of(uuid,integer,uuid)',
    find: 'and (v_s.ended_at is null or h.ended_at <= v_s.ended_at)', replace: '' },
  { arm: 'PARTY-TOTALS', name: '[party totals] a running hunt counts the ended ones alone', fn: 'public.hr_hunt_analyzer_of(uuid,integer,uuid)',
    find: 'and (v_s.ended_at is null or h.ended_at <= v_s.ended_at)', replace: 'and (h.id = v_s.id or h.ended_at <= coalesce(v_s.ended_at, now()))' },
  { arm: 'PARTY-TOTALS', name: '[party totals] a seat is named by who holds it now', fn: 'public.hr_hunt_view(uuid)',
    find: 'and (s.ended_at is null or o.entered_at <= s.ended_at)', replace: '' },
  { arm: 'PARTY-TOTALS', name: '[party totals] an ended hunt keeps the room\'s clock', fn: 'public.hr_hunt_section_view(uuid,integer)',
    find: "case when s.ended_at is null then jsonb_build_object('world_swing', i.world_swing, 'settled_to', i.settled_to) else '{}'::jsonb end",
    replace: "jsonb_build_object('world_swing', i.world_swing, 'settled_to', i.settled_to)" },
  /* THE ONE CLOSE (1191-leave-one-hero.sql): the 34 s horizon back, and no exit window at all, each red on each path */
  { arm: 'LEAVE-VIEWED', name: '[leave in 5 s] viewed: a Leave waits out the old live horizon (~34 s)', fn: 'public.hr_hunt_close_at(uuid)',
    find: 'extract(epoch from now() + make_interval(secs => 4000 / 1000.0) - b.at)', replace: 'extract(epoch from now() + make_interval(secs => 34000 / 1000.0) - b.at)' },
  { arm: 'LEAVE-CLOSED', name: '[leave in 5 s] closed: a Leave waits out the old live horizon (~34 s)', fn: 'public.hr_hunt_close_at(uuid)',
    find: 'extract(epoch from now() + make_interval(secs => 4000 / 1000.0) - b.at)', replace: 'extract(epoch from now() + make_interval(secs => 34000 / 1000.0) - b.at)' },
  { arm: 'LEAVE-VIEWED', name: '[leave in 5 s] viewed: no exit window (a death 3 s out is left behind)', fn: 'public.hr_hunt_close_at(uuid)',
    find: 'extract(epoch from now() + make_interval(secs => 4000 / 1000.0) - b.at)', replace: 'extract(epoch from now() - b.at)' },
  { arm: 'LEAVE-CLOSED', name: '[leave in 5 s] closed: no exit window (a death 3 s out is left behind)', fn: 'public.hr_hunt_close_at(uuid)',
    find: 'extract(epoch from now() + make_interval(secs => 4000 / 1000.0) - b.at)', replace: 'extract(epoch from now() - b.at)' },
  /* TALENTS-LIT (1141-talents-armed.sql): the member read without the Roads (the switch lit, the fight blind to the build) */
  { arm: 'TALENTS-LIT', name: '[talents] the lean state drops the Roads', fn: 'public.hr_hunt_member_state(uuid,integer)',
    find: "    'talents', public.hr_talents_engine_of(p_user, v_st.slot),\n", replace: '' },
  /* THE ANALYZER'S COINS (2027-05-15-analyzer-cover-coins.sql): each half of the cover read goes red on its own. */
  { arm: 'ANALYZER-COVER', name: '[analyzer coins] the coins leave out the loot sold to pay the store (the cards under-read the purse)', fn: 'public.hr_hunt_stats_of(uuid[],numeric,uuid,integer)',
    find: '  v_coins := v_coins + v_cover;\n', replace: '' },
  { arm: 'ANALYZER-COVER', name: '[analyzer coins] the loot value still prices the units sold to pay the store', fn: 'public.hr_hunt_stats_of(uuid[],numeric,uuid,integer)',
    find: ' - floor(coalesce((v_covered->>l.key)::numeric, 0))', replace: '' },
  /* CARRY IN MID-HUNT (2027-02-21-hunt-carry-in.sql): each rule of the carry goes red on its own defect. */
  { arm: 'CARRY-IN', name: '[carry-in] a carry never takes the shrimp out of the bag (a dupe)', fn: 'public.hr_hunt_restock(integer,text,bigint,uuid)',
    find: '  if v_have = p_qty then\n    delete from public.player_inventory where user_id = v_uid and slot = p_slot and item_id = p_item;\n  else\n    update public.player_inventory set qty = qty - p_qty where user_id = v_uid and slot = p_slot and item_id = p_item;\n  end if;',
    replace: '  null;' },
  /* (CARRY-HORIZON, 1129-carry-horizon.sql: the line grows where the carry lands, hr_hunt_carry_land) */
  { arm: 'CARRY-IN', name: '[carry-in] a carry overwrites the line it adds to (the stock already in it is lost)', fn: 'public.hr_hunt_carry_land()',
    find: 'qty_left = qty_left + v_r.qty', replace: 'qty_left = v_r.qty' },
  /* CARRY-HORIZON (1129-carry-horizon.sql; Security 2026-12-04 C-1): the landing ignores lands_at (the old read: the bag as it stands), or
     lands_at is the press itself. Each lets the carry play inside the seeds shown, and the foreseen death is dodged. */
  { arm: 'CARRY-HORIZON', name: '[carry-horizon] a pending carry lands at the next commit, whatever its lands_at', fn: 'public.hr_hunt_carry_land()',
    find: '  v_upto := new.settled_to;\n', replace: "  v_upto := 'infinity'::timestamptz;\n" },
  /* LEAVE-TOGETHER-HORIZON (1130-lever-sweep.sql; Security 2026-12-04 C-2, E-2): the put holds nothing, or the settle plays the pick. */
  { arm: 'LEAVE-TOGETHER-HORIZON', name: '[leave-horizon] a press while the party hunts is held to no horizon', fn: 'public.hr_party_leave_together_put(uuid,integer,boolean)',
    find: '         party_leave_together_from = greatest(v_until, coalesce(party_leave_together_from, v_until))', replace: '         party_leave_together_from = null' },
  { arm: 'LEAVE-TOGETHER-HORIZON', name: '[leave-horizon] the settle plays the leader\'s pick inside the horizon', fn: 'public.hr_party_leave_together_of(uuid,integer,uuid)',
    find: 'then ps.party_leave_together_was else ps.party_leave_together end', replace: 'then ps.party_leave_together else ps.party_leave_together end' },
  /* VALUE-CEILING (1129-carry-horizon.sql SEC-C3; Security 2026-12-04 C-3): the Level XP ceiling read at the POST-credit Level, as the body
     before 1129 read it after hr_apply: the window's claimed Level XP stands on the hero for the bound's read and is taken off again, so the
     forged credit lifts its own ceiling. Anchored on 1129's own splice text (literal there). */
  { arm: 'VALUE-CEILING', name: '[sec-c3] the Level XP ceiling is read after the credit it bounds', fn: AM,
    find: "    v_dz := public.hr_danger_bound(p_instance, p_user, p_slot, v_win);\n",
    replace: "    update public.player_state set level_xp = level_xp + coalesce((p_delta->>'level_xp')::numeric, 0)::bigint where user_id = p_user and slot = p_slot;\n    v_dz := public.hr_danger_bound(p_instance, p_user, p_slot, v_win);\n    update public.player_state set level_xp = level_xp - coalesce((p_delta->>'level_xp')::numeric, 0)::bigint where user_id = p_user and slot = p_slot;\n" },
  { arm: 'CARRY-HORIZON', name: '[carry-horizon] a carry lands at the press (lands_at = now())', fn: 'public.hr_hunt_restock(integer,text,bigint,uuid)',
    find: '  v_at := public.hr_hunt_lever_at(v_uid, p_slot);\n', replace: '  v_at := now();\n' },
  /* HUNT-EQUIP (1175-hunt-equip.sql; Tyler 2026-12-06): each rule of the in-hunt swap goes red on its own defect. */
  { arm: 'HUNT-EQUIP', name: '[hunt-equip] a piece goes on at the press, inside the seeds shown (lands_at = now())', fn: 'public.hr_hunt_equip(integer,jsonb,uuid)',
    find: '  v_at := public.hr_hunt_lever_at(v_uid, p_slot);\n', replace: '  v_at := now();\n' },
  { arm: 'HUNT-EQUIP', name: '[hunt-equip] a weapon of another type goes on in a hunt', fn: 'public.hr_hunt_equip(integer,jsonb,uuid)',
    find: '  if v_wk1 is distinct from v_wk0 then\n', replace: '  if false then\n' },
  { arm: 'HUNT-EQUIP', name: '[hunt-equip] the press never takes the piece out of the bag (a dupe)', fn: 'public.hr_hunt_equip(integer,jsonb,uuid)',
    find: '    delete from public.player_inventory where user_id = v_uid and slot = p_slot and item_id = v_item and qty <= v_need;\n    if not found then\n      update public.player_inventory set qty = qty - v_need where user_id = v_uid and slot = p_slot and item_id = v_item;\n    end if;\n',
    replace: '    null;\n' },
  /* HUNT-EQUIP-SEC (Security review of S-83, lane/sec-hunt-equip): what the rules protect, each on its own defect */
  { arm: 'HUNT-EQUIP-SEC', name: '[hunt-equip-sec] a plate set pressed before a seen death goes on at the press and dodges it (lands_at = now())', fn: 'public.hr_hunt_equip(integer,jsonb,uuid)',
    find: '  v_at := public.hr_hunt_lever_at(v_uid, p_slot);\n', replace: '  v_at := now();\n' },
  { arm: 'HUNT-EQUIP-SEC', name: '[hunt-equip-sec] the rules read the worn set only, not the pieces on their way', fn: 'public.hr_hunt_equip(integer,jsonb,uuid)',
    find: '    v_base := case when v_item is null then v_base - v_k else v_base || jsonb_build_object(v_k, v_item) end;\n', replace: '    null;\n' },
  { arm: 'HUNT-EQUIP-SEC', name: '[hunt-equip-sec] a replaced Rare\'s base reaches the bag beside the freed piece (a plain copy made)', fn: 'public.hr_hunt_carry_land()',
    find: '    if v_cur is not null and (v_was.id is null or v_was.base is distinct from v_cur) then\n', replace: '    if v_cur is not null then\n' },
  { arm: 'HUNT-EQUIP-SEC', name: '[hunt-equip-sec] a replaced Rare stays worn (its Traits play on another piece)', fn: 'public.hr_hunt_carry_land()',
    find: '      update public.trait_pieces set worn_slot = null, worn_equip_slot = null, worn_at = null where id = v_was.id;\n    end if;\n    if v_cur is not null', replace: '      null;\n    end if;\n    if v_cur is not null' },
  { arm: 'HUNT-EQUIP-SEC', name: '[hunt-equip-sec] a plain helm over a Rare of its own base reads as already worn', fn: 'public.hr_hunt_equip(integer,jsonb,uuid)',
    find: 'or exists (select 1 from public.trait_pieces t where t.user_id = v_uid and t.worn_slot = p_slot and t.worn_equip_slot = v_k and t.base = v_item) then', replace: 'then' },
  { arm: 'HUNT-EQUIP', name: '[hunt-equip] a piece on its way is lost when the hunt ends first', fn: 'public.hr_hunt_carry_land()',
    find: '      if v_r.item_id is not null and v_r.piece_id is null then\n        insert into public.player_inventory as pi (user_id, slot, item_id, qty) values (new.user_id, new.slot, v_r.item_id, 1)\n          on conflict (user_id, slot, item_id) do update set qty = pi.qty + 1;\n      end if;\n',
    replace: '' },
  { arm: 'HUNT-EQUIP-RARE', name: '[hunt-equip-rare] a piece on its way is not held (it could be sold twice over)', fn: 'public.hr_hunt_equip(integer,jsonb,uuid)',
    find: "set escrow = 'hunt_equip' where", replace: 'set escrow = null where' },
  { arm: 'HUNT-EQUIP-RARE', name: '[hunt-equip-rare] the landing wears the base and leaves the piece free (its Traits never play)', fn: 'public.hr_hunt_carry_land()',
    find: '    if v_r.piece_id is not null then\n      update', replace: '    if false then\n      update' },
  { arm: 'HUNT-EQUIP-RARE', name: '[hunt-equip-rare] an end first puts the piece\'s base in the bag (a plain copy made)', fn: 'public.hr_hunt_carry_land()',
    find: '      if v_r.item_id is not null and v_r.piece_id is null then\n', replace: '      if v_r.item_id is not null then\n' },
  { arm: 'CARRY-IN', name: '[carry-in] one key moves the stack twice', fn: 'public.hr_hunt_restock(integer,text,bigint,uuid)',
    find: '  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, c_verb);\n  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;\n', replace: '' },
  { arm: 'CARRY-IN', name: '[carry-in] a pending Leave takes a carry', fn: 'public.hr_hunt_restock(integer,text,bigint,uuid)',
    find: '  if v_s.leave_at is not null or v_s.change_at is not null then', replace: '  if false then' },
  { arm: 'CARRY-IN', name: '[carry-in] a carry lands in a hunt minutes behind its settle', fn: 'public.hr_hunt_restock(integer,text,bigint,uuid)',
    find: '  if public.hr_hunt_gap_ms(v_s) > c_slack_ms then', replace: '  if false then' },
  { arm: 'RUNE-TRUTH', name: '[rune-truth] a hunting hero\'s runes are read from the backpack (the false strike)', fn: 'public.hr_hunt_rune_state(uuid,integer,uuid,text,jsonb)',
    find: '  if p_session is not null then', replace: '  if false then' },
  { arm: 'RUNE-TRUTH', name: '[rune-truth] a rune above the hero\'s level reads ready', fn: 'public.hr_hunt_rune_state(uuid,integer,uuid,text,jsonb)',
    find: "case when coalesce(v_lv, 1) >= v_min then 'ready' else 'locked' end", replace: "'ready'" },
  { arm: 'RUNE-TRUTH', name: '[rune-truth] a weapon ability\'s version is read on Magic', fn: 'public.hr_hunt_rune_state(uuid,integer,uuid,text,jsonb)',
    find: "k.skill_id = v_row->>'skill'", replace: "k.skill_id = 'magic'" },
  { arm: 'RUNE-TRUTH', name: '[rune-truth] only the family\'s Chalked rune counts', fn: 'public.hr_hunt_rune_state(uuid,integer,uuid,text,jsonb)',
    find: "and b.qty_left > 0 and v_row->'runes' ? b.item_id", replace: "and b.qty_left > 0 and b.item_id like 'chalked_%'" },
  { arm: 'RUNE-TRUTH', name: '[rune-truth] the view says nothing of a rune above the level', fn: 'public.hr_hunt_settings_view(uuid,integer)',
    find: "when v_can is false and v_rune = 'locked' then 'rune_level' end", replace: "when false then 'rune_level' end" },
  /* THE RUNE LADDER (2027-03-08-rune-ladder-slots.sql): each server rule goes red on its own defect; the engine's are tests/hunt-core/abilities.mjs's. */
  { arm: 'RUNE-LADDER', name: '[rune ladder] a store rune above the level reads ready (the false promise)', fn: 'public.hr_hunt_rune_store_state(uuid,integer,text,text)',
    find: "case when coalesce(v_lv, 1) >= v_min then 'ready' else 'locked' end", replace: "'ready'" },
  { arm: 'RUNE-LADDER', name: '[rune ladder] the view says nothing of a store rune above the level', fn: 'public.hr_hunt_settings_view(uuid,integer)',
    find: "when v_can is false and v_store = 'locked' then 'store_level' ", replace: "when false then 'store_level' " },
  { arm: 'RUNE-LADDER', name: '[rune ladder] the view strikes a deeper store rune (the old partner rule)', fn: 'public.hr_hunt_rune_store_state(uuid,integer,text,text)',
    find: "if v_min <= 1 then return 'ready'; end if;", replace: "if v_min > 1 then return 'none'; end if; return 'ready';" },
  { arm: 'RUNE-LADDER', name: '[rune ladder] a slot may name any catalogue row', fn: 'public.hr_hunt_slot_check(jsonb)',
    find: "or not coalesce(public.hr_hunt_rune_spells()->v_id->'store' ? v_store, false)", replace: "" },
  { arm: 'RUNE-LADDER', name: '[rune ladder] a slot may name a row of no price', fn: 'public.hr_hunt_slot_check(jsonb)',
    find: "if v_store is null or v_type <> 'ability' or not coalesce(public.hr_hunt_rune_spells()->v_id->'store' ? v_store, false)", replace: "if false" },
  { arm: 'RUNE-LADDER', name: '[rune ladder] the settle charges a store rune at another row\'s price', fn: 'public.hr_hunt_apply_member(uuid,uuid,integer,uuid,uuid,jsonb,jsonb,jsonb)',
    find: "select public.hr_store_price(q.basic_id, v_sstep), q.kind into v_price, v_kind from public.hr_hunt_basic_supplies q where q.basic_id = v_k;", replace: "select public.hr_store_price(q.basic_id, v_sstep) + 1, q.kind into v_price, v_kind from public.hr_hunt_basic_supplies q where q.basic_id = v_k;" },
  /* RUNE SUPPLY PER SLOT (2027-03-24-rune-supply.sql): each server rule goes red on its own defect; the engine's are tests/hunt-core/abilities.mjs's. */
  { arm: 'RUNE-SUPPLY', name: '[rune supply] a slot naming no shop rune buys nothing when its runes run out (the old stop)', fn: 'public.hr_hunt_rune_supply(jsonb)',
    find: "if v_on = 'store' and v_store is null then", replace: "if false then" },
  { arm: 'RUNE-SUPPLY', name: '[rune supply] a slot under a shared ability\'s old name is never proved dry', fn: SS,
    find: "coalesce(z.takes, z.ability_id) = coalesce(a.takes, a.ability_id)", replace: 'false' },
  { arm: 'RUNE-SUPPLY', name: '[rune supply] the settle refuses a true runes_out', fn: SS,
    find: "when 'runes_out' then exists", replace: "when 'runes_out' then false and exists" },
  { arm: 'RUNE-SUPPLY', name: '[rune supply] a forged runes_out is proved with the slot\'s ticked runes still in the bag', fn: SS,
    find: "and b.qty_left - coalesce((p_delta->'uses'->>b.item_id)::bigint, 0) > 0))", replace: "and false))" },
  { arm: 'RUNE-SUPPLY', name: '[rune supply] a buying slot\'s forged runes_out is proved', fn: SS,
    find: "and x.rs->>'onEmpty' = 'leave'", replace: "" },
  { arm: 'RUNE-SUPPLY', name: '[rune supply] the proof counts runes the slot never ticked', fn: SS,
    find: "where b.session_id = p_session and x.rs->'own' @> jsonb_build_array(b.item_id)", replace: "where b.session_id = p_session and x.rs->'runes' @> jsonb_build_array(b.item_id)" },
  { arm: 'RUNE-SUPPLY', name: '[rune supply] a hunting hero\'s view counts runes the slot never ticked', fn: 'public.hr_hunt_rune_state(uuid,integer,uuid,text,jsonb)',
    find: "and b.qty_left > 0 and v_row->'runes' ? b.item_id and v_own @> jsonb_build_array(b.item_id)", replace: "and b.qty_left > 0 and v_row->'runes' ? b.item_id" },
  /* A FULL BAG SENDS ITS LOOT TO STORAGE (2580-hunt-loot-to-storage.sql) */
  { arm: 'BAG-ROOM', name: '[bag room] the loot sent to Storage stays in the bag too', fn: 'public.hr_hunt_loot_home(uuid,integer,uuid)',
    find: '    delete from public.player_inventory where user_id = p_user and slot = p_slot and item_id = v_r.item_id;\n', replace: '' },
  { arm: 'BAG-ROOM', name: '[bag room] the loot leaves the bag and never reaches Storage', fn: 'public.hr_hunt_loot_home(uuid,integer,uuid)',
    find: '  perform public.hr_storage_put(p_user, v_moved);\n', replace: '' },
  { arm: 'BAG-ROOM', name: '[bag room] Storage\'s room is not counted', fn: 'public.hr_hunt_loot_home(uuid,integer,uuid)',
    find: '      continue when v_room <= 0;\n', replace: '' },
  { arm: 'BAG-ROOM', name: '[bag room] the engine is told of the bag\'s room alone', fn: 'public.hr_hunt_room_of(uuid,uuid,jsonb)',
    find: "'bank_cap', v_cap + v_free + v_out)", replace: "'bank_cap', v_cap)" },
  { arm: 'BAG-ROOM', name: '[bag room] a kind already sent takes a second space (a watched hunt ends sooner)', fn: 'public.hr_hunt_room_of(uuid,uuid,jsonb)',
    find: 'v_cap + v_free + v_out', replace: 'v_cap + v_free' },
  { arm: 'BAG-ROOM', name: '[bag room] a kind Storage holds takes a space there again', fn: 'public.hr_hunt_room_of(uuid,uuid,jsonb)', find: "'inventory', v_home || v_bag", replace: "'inventory', v_bag" },
  { arm: 'BAG-ROOM', name: '[bag room] loot in the bag that may go home counts against the bag (a watched hunt ends sooner)', fn: 'public.hr_hunt_room_of(uuid,uuid,jsonb)',
    find: " or coalesce((v_loot->>k.item_id)::numeric, 0) >= (v_bag->>k.item_id)::numeric", replace: '' },
  /* A FULL BAG ENDS THE HUNT (1094-bag-full-ends-hunt.sql): the fuse lets a hunt's loot past the bag and all of Storage, and
     the proof that ends it refuses the honest end. */
  { arm: 'BAG-CAP', name: '[bag full] a hunt\'s loot passes the bag and all of Storage', fn: 'public.hr_apply(uuid,integer,bigint,uuid,jsonb)',
    find: " or v_stacks > v_st.bank_cap + public.hr_storage_room_cap(v_uid)) then", replace: ") then" },
  { arm: 'BAG-CAP', name: '[bag full] the proof forgets the hunt bag\'s lines that come home', fn: 'public.hr_hunt_settle_session(uuid,integer,uuid,jsonb)',
    find: "select b.item_id from public.hunt_bag b where b.session_id = p_session and b.qty_left > 0\n", replace: "select b.item_id from public.hunt_bag b where false\n" },
  /* 1169 (Security 2026-12-06 S-75 R-1): the lit proof counts what the fire took, and the lit escape stays gone */
  { arm: 'BAG-CAP-LIT', name: '[bag full lit] the proof forgets the kinds the walk burned (an honest lit end is refused)', fn: SS,
    find: "                                 union\n                                 select x.key from jsonb_each(case when public.hr_flag_on('inner_flame')",
    replace: "                                 union\n                                 select x.key from jsonb_each(case when false" },
  { arm: 'BAG-CAP-LIT', name: '[bag full lit] "the fire was lit" proves a full bag again (1096\'s escape: SF-1)', fn: SS,
    find: "      when 'bag_full' then (select count(*) from (\n",
    replace: "      when 'bag_full' then exists (select 1 from public.hunt_flame f where f.session_id = p_session) or (select count(*) from (\n" },
  /* TWO WRITES NOTHING READS (2027-03-30-dead-writes.sql): each stopped write goes red when it comes back, and the switch when it is deaf. */
  { arm: 'DEAD-WRITES', name: '[dead writes] the collection counter is stored with its switch off', fn: 'public.hr_apply(uuid,integer,bigint,uuid,jsonb)',
    find: "          if not v_collect then continue; end if;\n", replace: "" },
  { arm: 'DEAD-WRITES', name: '[dead writes] the switch cannot bring the collection counter back', fn: 'public.hr_apply(uuid,integer,bigint,uuid,jsonb)',
    find: "          if not v_collect then continue; end if;\n", replace: "          continue;\n" },
  { arm: 'DEAD-WRITES', name: '[dead writes] the gate swallows a counter that is not loot (the kill counters)', fn: 'public.hr_apply(uuid,integer,bigint,uuid,jsonb)',
    find: "        if v_prog->>'kind' = 'stat' and left(v_prog->>'key', 8) = 'ev:loot:' then\n", replace: "        if v_prog->>'kind' = 'stat' and left(v_prog->>'key', 3) = 'ev:' then\n" },
  { arm: 'DEAD-WRITES', name: '[dead writes] a settle journals a renown row again', fn: 'public.hr_apply(uuid,integer,bigint,uuid,jsonb)',
    find: "    -- ── RENOWN: NO RATCHET AND NO JOURNAL ROW (DEAD-WRITES, 2027-03-30-dead-writes.sql) ──\n",
    replace: "    insert into public.player_ledger (user_id, slot, kind, intent, meta) values (v_uid, v_slot, 'renown', 'renown_ratchet', jsonb_build_object('intent_id', p_intent_id));\n" },
  { arm: 'DEAD-WRITES', name: '[dead writes] a settle raises the renown mark again', fn: 'public.hr_apply(uuid,integer,bigint,uuid,jsonb)',
    find: "    -- ── RENOWN: NO RATCHET AND NO JOURNAL ROW (DEAD-WRITES, 2027-03-30-dead-writes.sql) ──\n",
    replace: "    update public.player_state ps set renown_high = greatest(coalesce(ps.renown_high, 0), coalesce(public.hr_renown_of(v_uid, v_slot), 0)) where ps.user_id = v_uid and ps.slot = v_slot;\n" },
  /* THE DEATH'S SKILLS ARE THE CATALOGUE'S COMBAT ROWS (2027-01-31-inner-flame.sql), never a weapon list: one left out goes red. */
  { arm: 'DEATHXP-SKILL', name: '[death skills] a death no longer prices Ranged', fn: 'public.hr_hunt_apply_member(uuid,uuid,integer,uuid,uuid,jsonb,jsonb,jsonb)',
    find: "  c_xp_skills constant text[] := array(select k.skill_id from public.hr_skills k where k.cat = 'combat' order by k.skill_id);",
    replace: "  c_xp_skills constant text[] := array(select k.skill_id from public.hr_skills k where k.cat = 'combat' and k.skill_id <> 'ranged' order by k.skill_id);" },
  /* LEAVE TOGETHER (2026-12-18-party-leave-together.sql): each server rule goes red on its own defect. */
  /* the box's one reading since 1025-own-heroes-apart.sql: hr_party_leave_together_of (said, else on only beside another account's hero) */
  { arm: 'PARTY-LEAVE', name: '[leave together] a cascade end is proven for an unticked hero', fn: SS,
    find: "      when 'party_member_left' then (public.hr_party_leave_together_of(p_user, p_slot, v_s.instance_id)",
    replace: "      when 'party_member_left' then (true or public.hr_party_leave_together_of(p_user, p_slot, v_s.instance_id)" },
  { arm: 'PARTY-LEAVE-KICK', name: '[leave together] the engine read never flags the kick', fn: 'public.hr_hunt_instance_read(uuid,integer)',
    find: "'kicked', exists (select 1 from public.hunt_parties p where p.id = v_i.id)", replace: "'kicked', false and exists (select 1 from public.hunt_parties p where p.id = v_i.id)" },
  { arm: 'PARTY-LEAVE', name: '[leave together] the engine read carries no box', fn: 'public.hr_hunt_instance_read(uuid,integer)',
    find: "'leave_together', public.hr_party_leave_together_of(h.user_id, h.slot, v_i.id),", replace: '' },
  { arm: 'PARTY-LEAVE', name: '[leave together] the party section shows a box that is not the hero\'s', fn: 'public.hr_hunt_party_view(uuid,integer)',
    /* (1130-lever-sweep.sql: the section shows the leader's pick) */
    find: "    'leave_together', public.hr_party_leave_together_pick(p_user, p_slot, v_pid),",
    replace: "    'leave_together', true," },
  { arm: 'PARTY-ROLE-WORN', name: '[party truth] the party section shows a fixed weapon over the world that pays the worn one', fn: 'public.hr_hunt_party_view(uuid,integer)',
    find: 'public.hr_hunt_weapon_of(m.user_id, m.slot) as weapon, h.id as sid,', replace: "'shield'::text as weapon, h.id as sid," },
  { arm: 'PARTY-LEAVE', name: '[leave together] a cascaded hero names another cascaded hero as the one who left', fn: 'public.hr_hunt_view(uuid)',
    find: "         and o.end_reason not in ('party_member_died', 'party_member_left')\n", replace: '' },
  /* (1130-lever-sweep.sql: the box is written by the one writer, hr_party_leave_together_put; a line said in town takes its plain path) */
  { arm: 'PARTY-LEAVE', name: '[leave together] one player\'s set writes every hero in that slot', fn: 'public.hr_party_leave_together_put(uuid,integer,boolean)',
    find: '     where user_id = p_user and slot = p_slot;\n    return;',
    replace: '     where slot = p_slot;\n    return;' },
  /* ONE RULE A PARTY (1093-party-rule.sql): the leader's line, every seat's; a seat in town while the rest hunt on says how it ended */
  { arm: 'PARTY-LEAVE', name: '[party rule] each seat reads its own line (the per-hero box)', fn: 'public.hr_party_leave_together_of(uuid,integer,uuid)',
    find: 'join public.player_state ps on ps.user_id = p.leader_user and ps.slot = p.leader_slot', replace: 'join public.player_state ps on ps.user_id = p_user and ps.slot = p_slot' },
  { arm: 'PARTY-LEAVE', name: '[party rule] a leader who said nothing leaves the rest hunting', fn: 'public.hr_party_leave_together_of(uuid,integer,uuid)',
    find: 'exists (select 1 from public.hunt_parties p2 where p2.id = p_party and p2.closed_at is null))', replace: 'false)' },
  { arm: 'PARTY-LEAVE', name: '[party rule] the seats hunting on are not told how a seat\'s hunt ended', fn: 'public.hr_hunt_party_view(uuid,integer)',
    find: "        'ended', case when v_r.sid is null and v_r.since is not null then (", replace: "        'ended', case when false then (" },
  { arm: 'PARTY-LEAVE-DIED', name: '[party rule] a seat that died is told as one that left', fn: 'public.hr_hunt_party_view(uuid,integer)',
    find: "select jsonb_build_object('why', e.end_reason, 'at', e.ended_at)", replace: "select jsonb_build_object('why', 'left', 'at', e.ended_at)" },
  /* (asOf since 1130-lever-sweep.sql restates the setter: a body with a later author is not carried over, so the plant goes on the arm's chain) */
  { arm: 'PARTY-LEAVE-IDEM', name: '[leave together] a second apply rewrites a body the file owns', fn: 'public.hr_party_leave_together_set(integer,boolean,uuid)',
    find: "hr_rpc_gate('party')", replace: "hr_rpc_gate('chat')", asOf: true },
  /* `asOf`: every spliced body now has a later author (hr_hunt_view 2027-02-10-settle-plan-cache.generated.sql,
     hr_hunt_instance_read 2027-02-02-settle-cost.sql, hr_hunt_party_view 2027-01-25-town-defaults.sql,
     hr_hunt_settle_session 2027-02-11-no-fight-settle.sql), so none is carried over: the plant goes on the arm's chain. */
  /* RUNE-LADDER-IDEM bites: a body the five files write, moved on the chain as of them, is moved back by the second apply. */
  { arm: 'RUNE-LADDER-IDEM', name: '[rune ladder] a second apply rewrites a store rune\'s spell table', fn: 'public.hr_hunt_rune_spells()', asOf: true,
    find: '"rend":{"skill":"melee"', replace: '"rend":{"skill":"magic"' },
  /* the anchor is the CASE arm's head, which the whole chain's body (the harness's pre-check) and the body as of the file both hold:
     1025-own-heroes-apart.sql moved what follows it */
  { arm: 'PARTY-LEAVE-IDEM', name: '[leave together] §0 takes a spliced body another file moved', fn: SS, asOf: true,
    find: "      when 'party_member_died' then ",
    replace: "      when 'party_member_died' then /* moved */ " },
  { arm: 'PARTY-LEAVE', name: '[leave together] a cascaded hero is closed where its window began (its stretch unsettled)', fn: SS,
    find: '    perform public.hr_hunt_close(p_session, v_end, v_end_at, true);',
    replace: "    perform public.hr_hunt_close(p_session, v_end, case when v_end like 'party_member_%' then v_s.settled_to else v_end_at end, true);" },
  /* 1005-lever-horizon.sql: each lever's deferral, planted away */
  { arm: 'NO-DODGE-LEVERS', name: '[lever-horizon] a Blessing bought mid-hunt counts from now again', fn: 'public.hr_blessing_buy(integer,integer,bigint,uuid)',
    find: 'values (v_uid, p_slot, 1, v_price, public.hr_hunt_lever_at(v_uid, p_slot));', replace: 'values (v_uid, p_slot, 1, v_price, now());' },
  /* MOVED here from tests/settle-hooks.mjs (lane/level-costs): with ONE Blessing that arm holds it before the window; this one buys it inside */
  { arm: 'NO-DODGE-LEVERS', name: '[level-costs] a Blessing bought during the window covers it (the take reads no bought_at)', fn: 'public.hr_blessing_take(uuid,integer,uuid,jsonb,timestamp with time zone)',
    find: '   where b.user_id = p_user and b.slot = p_slot and b.bought_at <= p_from;', replace: '   where b.user_id = p_user and b.slot = p_slot;' },
  { arm: 'NO-DODGE-LEVERS', name: '[lever-horizon] the settle never reads a hold (a bar, option or setup change plays at once)', fn: 'public.hr_hunt_setup_of(hunt_sessions)',
    find: 'where h.session_id = p_s.id and h.until >= p_s.settled_to', replace: 'where false' },
  { arm: 'TALENTS-IN-HUNT', name: '[talents-in-hunt] the settle never reads the build a hold keeps (a talent picked in a hunt plays at once)', fn: 'public.hr_talents_engine_of(uuid,integer)',
    find: "(select h.setup->'talents' from", replace: "(select null::jsonb from" },
  { arm: 'TALENTS-IN-HUNT', name: '[talents-in-hunt] a talent press holds nothing', fn: 'public.hr_hunt_talents_hold(uuid,integer)',
    find: 'if found then perform', replace: 'if false then perform' },
  { arm: 'TALENTS-IN-HUNT', name: '[talents-in-hunt] a Reset is taken in a hunt (the approved table: in town)', fn: 'public.hr_talent_reset(integer,bigint,uuid)',
    find: "  v_r := public.hr_hunt_open_refusal('talent_reset', v_uid, p_slot);\n", replace: '' },
  { arm: 'BOTH-PATH-TALENTS', name: '[talents] a Level credited with auto-spend on places nothing (its points wait for the next press)', fn: 'public.hr_talent_standing()',
    find: "if (s->>'placed')::int > 0 then", replace: 'if false then' },
  { arm: 'NO-DODGE-LEVERS', name: '[lever-horizon] the horizon is the settled point (no look-ahead held)', fn: 'public.hr_hunt_seed_horizon(uuid)',
    find: ' + make_interval(secs => 32000 / 1000.0)', replace: '' },
  /* 1052-settle-flush.sql: each horizon back on the saved clock alone (an unsaved confirm's seeds forgotten) */
  { arm: 'FLUSH-HORIZON', name: '[settle-flush] the seed horizon is the saved clock\'s alone (a Blessing, a bar or setup change under the flush)', fn: 'public.hr_hunt_seed_horizon(uuid)',
    find: ', now() + make_interval(secs => 2000 / 1000.0))', replace: ')' },
  /* 1053-lever-gates.sql: the hold seat and the scale back on the live tables at once */
  { arm: 'FLUSH-HORIZON', name: '[lever-gates] the engine reads the leader\'s latest hold pick at once', fn: 'public.hr_hunt_instance_read(uuid,integer)',
    find: "'hold_seat', (select public.hr_party_hold_played(p, v_i.settled_to) from public.hunt_parties p", replace: "'hold_seat', (select p.hold_seat from public.hunt_parties p" },
  { arm: 'FLUSH-HORIZON', name: '[lever-gates] a hold pick mid-hunt is written to play at once', fn: 'public.hr_party_hold_put(uuid,integer)',
    find: '  if v_until is null then\n', replace: '  if true then\n' },
  /* (retired with hr_hunt_live_horizon_at, 1191-leave-one-hero.sql: "the live horizon is the saved clock's alone (a leave under the flush)";
     a Leave lands in its exit window, LEAVE-VIEWED / LEAVE-CLOSED and their [leave in 5 s] mutants) */
  { arm: 'NO-DODGE', name: 'a leave closes the hunt at once again (the foreseen death is dodged)', fn: 'public.hr_hunt_leave_pending(uuid,integer)', /* gm-tools moved the pending leave into this helper */
    /* 2027-05-20-yard-stop.sql restated it: leave_at is hr_hunt_close_at (a hunt's horizon, a training session's press) */
    find: '    update public.hunt_sessions set leave_at = public.hr_hunt_close_at(v_s.id), version = version + 1 where id = v_s.id;',
    replace: "    perform public.hr_hunt_close(v_s.id, 'left', now(), true);" },
  { arm: 'VALUE', name: 'the gold bound is gone', fn: AM,
    find: "  if jsonb_typeof(p_delta->'gold') = 'number' and (p_delta->>'gold')::numeric > v_kills * v_vb_gold * v_vb_h then", replace: '  if false then' },
  { arm: 'VALUE', name: 'an undroppable item passes the drop bound', fn: AM,
    /* 1249-gear-cuts-family-bound.sql: the bound reads a family by its base (S-110) */
    find: '             select max(coalesce((b.drops->>g.fam)::numeric, 0)) from public.hr_hunt_kill_bounds b', replace: '             select 1000000 from public.hr_hunt_kill_bounds b' },
  { arm: 'VALUE', name: '[FRESH respawn x6] the kill bound is lifted', fn: AM,
    find: '  if v_kills > v_kmax then', replace: '  if v_kills > v_kmax * 1000 then' },
  { arm: 'FORFEIT', name: '[#57] a refused window is never forfeited (the hero is trapped)', fn: SR,
    find: '  if v_n >= c_forfeit_after then', replace: '  if false then' },
  /* (the instance twin of the seat's below: caught by the world-code leg, kills_over, and the instance's own, bad_world_swing) */
  { arm: 'FORFEIT', name: '[#73] a landed commit keeps the instance\'s refusal count (a world code\'s too)', fn: AI,
    find: 'settled_to = v_to, next_swing_at = v_to, refusals = 0, version = version + 1', replace: 'settled_to = v_to, next_swing_at = v_to, version = version + 1' },
  /* PARTY ISOLATION (2027-01-22-party-settle-isolation.sql, threat model #7): each leg goes red on its own defect. */
  { arm: 'FORFEIT', name: '[party isolation] a landed commit keeps the seat\'s refusal count', fn: AI,
    find: "    update public.hunt_sessions set refusals = 0\n     where id in (select (e.value->>'session')::uuid from jsonb_array_elements(p_members) e) and refusals > 0;\n",
    replace: '' },
  { arm: 'PARTY-GRIEF', name: '[party isolation] a member\'s own refusal is counted on the instance again (the party forfeits)', fn: SR,
    find: "  if jsonb_typeof(p_answer->'member') = 'object'", replace: "  if false and jsonb_typeof(p_answer->'member') = 'object'" },
  { arm: 'PARTY-WORLD', name: '[#73] a world refusal is counted on the seat that tripped it (the party forfeits one seat at a time)', fn: SR,
    find: "    if coalesce(p_answer->>'error', '') = any (c_world) then", replace: '    if false then' },
  { arm: 'PARTY-GRIEF', name: '[party isolation] the refused exit no longer names the member it was proving', fn: AI,
    find: "      || case when v_cur is not null then jsonb_build_object('member', v_cur) else '{}'::jsonb end);", replace: '      );' },
  { arm: 'PARTY-GRIEF', name: '[party isolation] the member\'s value half is not attributed', fn: AI,
    find: "      v_cur := jsonb_build_object('user', v_m->'user', 'slot', v_m->'slot', 'session', v_m->'session');\n      v_h := public.hr_hunt_apply_member(",
    replace: "      v_cur := null;\n      v_h := public.hr_hunt_apply_member(" },
  { arm: 'PARTY-GRIEF', name: '[party isolation] a seat\'s sixth refusal ends every seat', fn: SR,
    find: "      v_forfeit := public.hr_hunt_forfeit_seat(p_instance, v_seat.id, v_ans->>'error', v_ans->'detail', v_n);",
    replace: "      v_forfeit := public.hr_hunt_forfeit(p_instance, v_ans->>'error', v_ans->'detail');" },
  { arm: 'FORFEIT', name: 'a forfeited hunt reads forfeit from the pruned ledger again', fn: 'public.hr_hunt_view(uuid)',
    find: "'forfeit', s.forfeit,", replace: "'forfeit', exists (select 1 from public.player_ledger l where l.session_id = s.id and l.intent = 'window_forfeit')," },
  /* (re-anchored on 2027-01-22-party-settle-isolation.sql: every seat ends through hr_hunt_forfeit_seat) */
  { arm: 'FORFEIT', name: 'a forfeit ends the hunt now instead of at the last accepted boundary', fn: 'public.hr_hunt_forfeit_seat(uuid,uuid,text,jsonb,integer)',
    find: "  perform public.hr_hunt_close(v_s.id, v_end, v_i.settled_to, true);", replace: "  perform public.hr_hunt_close(v_s.id, v_end, now(), true);" },
  { arm: 'FORFEIT-PLAN', name: 'a forfeit runs no plan (Andy\'s Tower four stayed idle)', fn: 'public.hr_hunt_forfeit_seat(uuid,uuid,text,jsonb,integer)',
    find: '  perform public.hr_hunt_resume(v_s.user_id, v_s.slot, v_s.id, v_end, v_ev0);\n', replace: '' },
  { arm: 'FORFEIT-HOME-WHOLE', name: 'a forfeited hero keeps the HP it had (the close writes no max HP)', fn: 'public.hr_hunt_close(uuid,text,timestamp with time zone,boolean)',
    find: "       set hp = (public.hr_vitals_of(v_s.user_id, v_s.slot) ->> 'max_hp')::int\n", replace: '       set hp = hp\n' },
  { arm: 'DEPLOY', name: '[deploy v0.2.32] a world of the shape the catalogue just replaced counts toward the forfeit again', fn: AI,
    find: "        return public.hr_hunt_settle_held(p_instance, p_world_from, v_first, jsonb_build_object('ok', false, 'error', 'world_shape_moved',",
    replace: "        return public.hr_hunt_settle_refused(p_instance, p_world_from, v_first, jsonb_build_object('ok', false, 'error', 'world_shape_moved'," },
  { arm: 'DEPLOY', name: '[deploy] the replaced shape is held forever (no grace)', fn: AI,
    find: '      if v_move.prev_shape is not null and v_move.moved_at > now() - c_shape_grace', replace: '      if v_move.prev_shape is not null' },
  { arm: 'DEPLOY', name: '[deploy] a world of any shape the settle names is held', fn: AI,
    find: "         and v_wj->'v' = to_jsonb(v_move.prev_version) and v_wj->'s' = to_jsonb(v_move.prev_shape)", replace: '         and true' },
  { arm: 'DEPLOY', name: '[deploy] the catalogue move is never recorded', fn: 'public.hr_hunt_world_shape_moved()',
    find: '    where (m.version, m.shape) is distinct from (excluded.version, excluded.shape);', replace: '    where false;' },
  { arm: 'DEPLOY', name: '[deploy] the engine read carries no catalogue shape', fn: 'public.hr_hunt_instance_read(uuid,integer)',
    find: "'world_shape', (select jsonb_build_object('v', w.version, 's', w.shape) from public.hr_hunt_world_shape w where w.id),", replace: '' },
  { arm: 'VALUE', name: 'the world byte bound is not asked', fn: AI,
    find: "    if octet_length(v_world) > public.hr_hunt_limit('world_max_bytes') then", replace: '    if false then' },
  { arm: 'VALUE', name: 'a world of any shape is stored', fn: AI,
    find: "    if jsonb_typeof(v_wj) <> 'object' or (v_wj->>'v')::int is distinct from v_shape.version", replace: "    if false and (v_wj->>'v')::int is distinct from v_shape.version" },
  { arm: 'VALUE', name: 'the world swing may run backwards', fn: AI,
    find: '  if v_wsw < v_i.world_swing or v_wsw > v_i.world_swing + v_win / v_tick then', replace: '  if false then' },
  { arm: 'VALUE', name: '[C2 silent store] a store buy lands on a hero that chose end', fn: AM,
    find: "      if not (v_supply->>'supply_source' = 'store' or v_supply->>'on_empty' = 'switch') then", replace: '      if false then' },
  { arm: 'VALUE', name: '[C2 two lanes] the food lane cap admits ten times its uses', fn: AM,
    /* (the line restated in 2026-10-25-settle-hooks.sql, own drinks on the same lane) */
    find: "(v_ukind->>'mana')::bigint, 0) > v_win / v_cons + 1", replace: "(v_ukind->>'mana')::bigint, 0) > 10 * v_win / v_cons + 1" },
  { arm: 'OWN-DRINK', name: '[own drinks] the session half admits only heal and ammo uses again', fn: SS,
    find: "v_kind is distinct from 'heal' and v_kind is distinct from 'mana' and v_kind is distinct from 'ammo' then",
    replace: "v_kind is distinct from 'heal' and v_kind is distinct from 'ammo' then" },
  { arm: 'STORE', name: '[C2 one gold] the applier prices a use at one gold', fn: AM,
    find: '      v_cost := v_cost + v_n * v_price;', replace: '      v_cost := v_cost + v_n;' },
  /* ACCOUNT GOLD (2026-12-15-account-gold.sql): the store bill is journalled by the instance, after every member's coins. */
  { arm: 'STORE', name: 'a store use is not journalled', fn: AI,
    find: "        values ((v_p->>'user')::uuid, (v_p->>'slot')::int, 'hunt', 'supply_buy', -(v_p->>'cost')::bigint, -(v_p->>'units')::bigint,",
    replace: "        values ((v_p->>'user')::uuid, (v_p->>'slot')::int, 'hunt', 'supply_bought', -(v_p->>'cost')::bigint, -(v_p->>'units')::bigint," },
  { arm: 'PARTY', name: 'a settle of some members lands', fn: AI,
    /* (re-anchored on 2026-11-16-hunt-density-bounds.sql: every refusal after the lock is counted) */
    find: "    return public.hr_hunt_settle_refused(p_instance, p_world_from, v_first, jsonb_build_object('ok', false, 'error', 'member_set'));", replace: "    null;" },
  { arm: 'PARTY-VIEW', name: 'the party section keeps the old seats key for HP max', fn: 'public.hr_hunt_party_view(uuid,integer)',
    find: "'hp_max', case when", replace: "'max_hp', case when" },
  { arm: 'PARTY-VIEW', name: 'the party section does not name the world unit', fn: 'public.hr_hunt_party_view(uuid,integer)',
    find: "'unit', v_r.unit_id,", replace: "'unit_id', v_r.unit_id," },
  /* (re-anchored on 2027-01-25-town-defaults.sql: a hunting member's mana falls back to its max mana) */
  { arm: 'PARTY-VIEW', name: 'the vitals are not read off the pose', fn: 'public.hr_hunt_party_view(uuid,integer)',
    find: "        'mana', case when v_r.sid is not null then coalesce(v_v->'mana', v_mx->'max_mana') end,", replace: "        'mana', null::jsonb," },
  /* PARTY-STAMINA-POOL (2027-04-26-party-stamina-truth.sql): the stored column again (F7), and a pool with no warning. */
  { arm: 'PARTY-STAMINA-POOL', name: '[party stamina] the party section reads the stored column: a rested seat reads empty at the Start', fn: 'public.hr_hunt_party_view(uuid,integer)',
    find: 'then public.hr_stamina_of(v_r.user_id, v_r.slot, v_r.settled_to) end;',
    replace: 'then (select q.stamina_ms from public.player_state q where q.user_id = v_r.user_id and q.slot = v_r.slot) end;' },
  { arm: 'PARTY-STAMINA-POOL', name: '[party stamina] a seat at the line warns nobody', fn: 'public.hr_hunt_party_view(uuid,integer)',
    find: 'case when v_stam <= 900000 then', replace: 'case when v_stam <= 0 then' },
  /* TOWN DEFAULTS (2027-01-25-town-defaults.sql): each leg goes red on its own defect. */
  { arm: 'TOWN-DEFAULTS', name: '[town defaults] an unset option reads null again (no role default)', fn: 'public.hr_hunt_settings_view(uuid,integer)',
    find: "    v_val := coalesce(nullif(v_opt->v_o.opt, 'null'::jsonb), v_unit->v_o.opt, v_o.dflt, v_rdef->v_o.opt);",
    replace: "    v_val := coalesce(nullif(v_opt->v_o.opt, 'null'::jsonb), v_unit->v_o.opt, v_o.dflt);" },
  { arm: 'TOWN-DEFAULTS', name: '[town defaults] the party is ignored (every hero reads its alone pick)', fn: 'public.hr_hunt_role_default(text,text[])',
    find: "  select d.j->p_role->(case when cardinality(p.roles) <= 1 then 'solo'", replace: "  select d.j->p_role->(case when true then 'solo'" },
  { arm: 'FIRST-MANA', name: '[town defaults] the hero\'s mana has no fallback before the world', fn: 'public.hr_hunt_section_view(uuid,integer)',
    find: "      'mana', coalesce(v_me->((v_uf->>'mana')::int), case when s.ended_at is null then to_jsonb(v_mpmax) end), 'mana_max', to_jsonb(v_mpmax),",
    replace: "      'mana', v_me->((v_uf->>'mana')::int), 'mana_max', to_jsonb(v_mpmax)," },
  { arm: 'FIRST-MANA', name: '[town defaults] a member\'s mana has no fallback before the world', fn: 'public.hr_hunt_party_view(uuid,integer)',
    find: "        'mana', case when v_r.sid is not null then coalesce(v_v->'mana', v_mx->'max_mana') end,\n        'mana_max', case when v_r.sid is not null then coalesce(v_v->'mana_max', v_mx->'max_mana') end,",
    replace: "        'mana', v_v->'mana',\n        'mana_max', v_v->'mana_max'," },
  { arm: 'REPLAY', name: 'the instance CAS is gone', fn: AI,
    find: '  if v_i.world_swing <> p_world_from then', replace: '  if false then' },
  { arm: 'TICK-1', name: '[C2 instance unmoved] the instance swing counter is not written', fn: AI,
    find: '       set world = case when v_n > 0 then v_world end, world_swing = v_wsw,', replace: '       set world = case when v_n > 0 then v_world end, world_swing = world_swing,' },
  { arm: 'OWN', name: 'own uses are not journalled supply_own', fn: SS,
    find: "        values (p_user, p_slot, 'hunt', 'supply_own', 0, -v_used_n,", replace: "        values (p_user, p_slot, 'hunt', 'hunt_consume', 0, -v_used_n," },
  { arm: 'TALLY', name: 'the fold counts one kill the ledger does not hold', fn: SS,
    find: 'kills = t.kills + v_kills,', replace: 'kills = t.kills + v_kills + 1,' },
  { arm: 'TALLY', name: 'the fold drops the own-supply rows', fn: SS,
    find: 'supplies = public.hr_jsonb_add(t.supplies, v_sup)', replace: 'supplies = t.supplies' },
  /* the tally's one write a member (2027-04-08-member-write-once.sql folds the store bill into it; each column keeps its own condition) */
  { arm: 'REPORT', name: 'the report keeps only the last window (never folded)', fn: AM,
    find: '           report = public.hr_hunt_report_add(t.report,', replace: "           report = public.hr_hunt_report_add('{}'::jsonb," },
  { arm: 'ANALYZER', name: 'the analyzer tally is not folded', fn: AM,
    find: 'then public.hr_hunt_tally_add(t.dealt, coalesce(p_analyzer->\'dealt\', \'{}\'::jsonb)) else t.dealt end,', replace: 'then t.dealt else t.dealt end,' },
  /* 'a free character reads the analyzer' RETIRED 2026-10-19: 2026-10-26-hunt-analyzer-basic.sql gives every
     character the basic analyzer, so the live body has no premium gate to remove. */
  { arm: 'DEATHXP', name: 'the applier stops bounding the Level\'s death price', fn: AM,
    find: "        if v_n > public.hr_death_xp_mode_max('level', v_cur, v_mode.death_loss_pm) then", replace: '        if false then' },
  { arm: 'DEATHXP', name: 'the Level\'s death price is never debited', fn: AM,
    find: '        update public.player_state set level_xp = level_xp - v_n where user_id = p_user and slot = p_slot;', replace: '        null;' },
  { arm: 'DEATHXP-LEVEL', name: 'the settle puts the never-de-level floor back (a death that crosses a Level is refused)', fn: AM,
    find: "        if v_n > public.hr_death_xp_mode_max('level', v_cur, v_mode.death_loss_pm) then",
    replace: "        if v_n > public.hr_death_xp_mode_max('level', v_cur, v_mode.death_loss_pm) or public.hr_char_level(v_cur - v_n) < public.hr_char_level(v_cur) then" },
  { arm: 'DEATHXP-LEVEL', name: 'the death event does not name the Level it took', fn: AM,
    find: "'level_from', v_lfrom, 'level_to', v_lto)", replace: "'level_from', null::int, 'level_to', null::int)" },
  { arm: 'DEATHXP-LEVEL', name: 'the death log drops the Level pair', fn: 'public.hr_death_log_view(uuid,integer)',
    find: "then jsonb_build_object('level_from', (d.data->>'level_from')::int, 'level_to', (d.data->>'level_to')::int)", replace: "then '{}'::jsonb" },
  { arm: 'DEATHXP-BLESS', name: 'the settle ignores the Blessings a hero holds', fn: AM,
    find: '    v_bless := public.hr_blessing_take(p_user, p_slot, p_session, v_dx, v_s.settled_to);', replace: '    v_bless := null;' },
  { arm: 'DEATHXP-BLESS', name: 'the death log drops the Blessings a death used', fn: 'public.hr_death_log_view(uuid,integer)',
    find: "then jsonb_build_object('blessings', jsonb_array_length(b.meta->'tiers'))", replace: "then '{}'::jsonb" },
  { arm: 'STAMINA', name: 'a hunt that ends counts nothing for life', fn: 'public.hr_life_hunt()', find: "'stat', 'life:hunts', '', 1,", replace: "'stat', 'life:hunts', '', 0," },
  { arm: 'STAMINA', name: 'a new best waits for the commit', fn: 'public.hr_hunt_apply_instance(uuid,bigint,jsonb,jsonb,uuid,integer)', find: 'set constraints public.hr_hunt_best_on_end immediate;', replace: '' },
  { arm: 'STAMINA', name: 'the first kills stand in the order their settles landed', fn: 'public.hr_first_kill_note()', find: 'order by k collate "C"', replace: '' },
  { arm: 'STAMINA', name: 'a first kill is not told', fn: 'public.hr_first_kill_note()', find: 'unnest(t.first_kills || substring(new.key from 17))', replace: 'unnest(t.first_kills)' },
  { arm: 'STAMINA', name: 'the applier stops proving the pool', fn: AM,
    find: '  if v_e <> greatest(0, v_s0 - v_paid) then', replace: '  if v_e < 0 then' },
  { arm: 'VALUE', name: 'the Level XP bound is gone', fn: AM,
    find: "  if jsonb_typeof(p_delta->'level_xp') = 'number' and (p_delta->>'level_xp')::numeric\n       > v_kills * v_vb_xp * v_vb_h * public.hr_live_xp_max_pm(p_user, v_s.hunt_id, v_s.settled_to, v_to) / 1000.0 then", replace: '  if false then' },
  { arm: 'VALUE', name: 'a died end is proven without a death', fn: SS,
    find: "      when 'died' then v_deaths >= 1", replace: "      when 'died' then true" },
  { arm: 'END', name: 'a journalled death owes no end', fn: SS,
    find: '    if v_deaths >= 1\n       or', replace: '    if false\n       or' },
  { arm: 'VALUE', name: 'a stamina end is proven on any pool', fn: SS,
    find: "                                     where ps.user_id = p_user and ps.slot = p_slot), 1) <= 0", replace: "                                     where ps.user_id = p_user and ps.slot = p_slot), 1) >= 0" },
  { arm: 'STAMINA', name: 'the premium cap is everyone\'s', fn: 'public.hr_stamina_cap(uuid,integer,timestamp with time zone)',
    find: "               then public.hr_hunt_limit('stamina_premium_min') else public.hr_hunt_limit('stamina_free_min') end)::bigint * 60000",
    replace: "               then public.hr_hunt_limit('stamina_premium_min') else public.hr_hunt_limit('stamina_premium_min') end)::bigint * 60000" },
  /* BETA: each premium surface bypassing the one check (reading the column itself) goes red. */
  { arm: 'BETA', name: 'the one check ignores the beta switch', fn: 'public.hr_premium_until(uuid,integer)',
    find: "case when public.hr_flag_on('beta_premium') then 'infinity'::timestamptz else ps.premium_until end", replace: 'ps.premium_until' },
  { arm: 'BETA', name: 'the premium section reads the column, not the check', fn: 'public.hr_premium_view(uuid,integer)',
    find: "'active', a.prem,", replace: "'active', coalesce(ps.premium_until > now(), false)," },
  { arm: 'BETA', name: 'the stamina rest reads the column, not the check', fn: 'public.hr_stamina_of(uuid,integer,timestamp with time zone)',
    find: '  v_pu := public.hr_premium_until(p_user, p_slot);',
    replace: '  select ps.premium_until into v_pu from public.player_state ps where ps.user_id = p_user and ps.slot = p_slot;' },
  { arm: 'BETA', name: 'premium outfits read the column, not the check', fn: 'public.hr_outfit_owned(uuid,integer)',
    find: 'public.hr_premium_active(p_user, p_slot, now())',
    replace: 'coalesce((select ps.premium_until > now() from public.player_state ps where ps.user_id = p_user and ps.slot = p_slot), false)' },
  { arm: 'BETA', name: 'the login claim reads the column, not the check', fn: 'public.hr_login_claim(integer,uuid)',
    find: '  if not public.hr_premium_active(v_uid, p_slot, now()) then',
    replace: '  if not coalesce((select ps.premium_until > now() from public.player_state ps where ps.user_id = v_uid and ps.slot = p_slot), false) then' },
  { arm: 'BETA', name: 'the full analyzer reads the column, not the check', fn: 'public.hr_hunt_analyzer_view(uuid,integer)',
    find: '  select case when public.hr_premium_active(p_user, p_slot, now())',
    replace: '  select case when coalesce((select ps.premium_until > now() from public.player_state ps where ps.user_id = p_user and ps.slot = p_slot), false)' },
  /* The resume is hr_hunt_resume since 2027-04-24-bench-resume.sql (hr_hunt_apply_member's step (7) is one call of it): the
     two faults below are the ones this table always planted, re-aimed at the body that now runs them. */
  { arm: 'RESUME', name: 'an automatic end resumes nothing', fn: HR,
    find: '  if v_ok then\n    update public.player_state', replace: '  if false then\n    update public.player_state' },
  { arm: 'RESUME', name: 'a resume ignores the bench\'s inputs', fn: RP,
    find: "    when not public.hr_resume_has_inputs(p_user, p_slot, p_kind, p_id) then jsonb_build_object('ok', false, 'why', 'dry')\n", replace: '' },
  /* BENCH-RESUME (Tyler 2026-11-15): each rule of the count, dropped. */
  { arm: 'RESUME', name: '[bench-resume] the settle never calls the resume', fn: AM,
    find: "  perform public.hr_hunt_resume(p_user, p_slot, p_session, v_h->>'ended', v_ev0);\n", replace: '' },
  { arm: 'RESUME', name: '[bench-resume] a resumed bench has no count (the 11-01 burn)', fn: HR,
    find: '           active_left = v_left,\n', replace: '           active_left = null,\n' },
  { arm: 'RESUME', name: '[bench-resume] Enter remembers the run\'s count, not what the stock could make', fn: AL,
    find: 'coalesce(public.hr_bench_makes(p_user, p_slot, p_id), 100000)) as n', replace: '100000::bigint) as n' },
  /* (re-aimed: 1079-one-town-work-cut.sql restated hr_bench_makes on the hearth's one fuel; the bag's half had no mutant of its own) */
  { arm: 'RESUME', name: '[bench-resume] the stock at Enter leaves Storage out', fn: BM,
    find: '\n       + coalesce((select b.qty from public.account_bank b where b.user_id = p_user and b.item_id = f.fuel), 0)', replace: '' },
  { arm: 'RESUME', name: '[bench-resume] the stock at Enter leaves the bag out', fn: BM,
    find: 'coalesce((select v.qty from public.player_inventory v where v.user_id = p_user and v.slot = p_slot and v.item_id = f.fuel), 0)', replace: '0::bigint' },
  /* (skills-from-storage.mjs resume_bag_only, re-aimed at the chain end's body when the bench left: the end's own Storage read) */
  { arm: 'RESUME', name: '[bench-resume] the resume at the end leaves Storage out', fn: 'public.hr_resume_has_inputs(uuid,integer,text,text)',
    find: 'coalesce(public.hr_bench_makes(p_user, p_slot, p_id), 1) >= 1',
    replace: 'coalesce((select v.qty from public.player_inventory v where v.user_id = p_user and v.slot = p_slot and v.item_id = public.hr_hearth_fuel_of(p_id)), 0) >= 1' },
  /* (re-aimed: 2027-04-25-hunt-itinerary.sql restated the trigger; the CASE's last branch is the stopped bench's now) */
  { arm: 'RESUME', name: '[bench-resume] a bench that was not running at Enter keeps an old count', fn: LN,
    find: '      then public.hr_activity_left(old.user_id, old.slot, old.last_activity_kind, old.last_activity_id, old.last_activity_left) end;\n',
    replace: '      then public.hr_activity_left(old.user_id, old.slot, old.last_activity_kind, old.last_activity_id, old.last_activity_left) else old.last_activity_left end;\n' },
  { arm: 'RESUME', name: '[bench-resume] a change of ground forgets the job', fn: LN,
    find: "  if new.active_kind = 'combat' and old.active_kind is distinct from 'combat' then\n", replace: "  if new.active_kind = 'combat' then\n" },
  { arm: 'RESUME', name: '[bench-resume] a bench with no count left starts on the hunt\'s loot', fn: RP,
    find: "    when p_left is null then jsonb_build_object('ok', false, 'why', 'no_count')\n", replace: '' },
  /* (re-aimed: the restated hr_hunt_resume says `left` on the hunt too; this is the ledger row's) */
  { arm: 'RESUME', name: '[bench-resume] the journal does not say the count it restored', fn: HR,
    find: "'at', v_home)\n              || case when v_left is not null then jsonb_build_object('left', v_left) else '{}'::jsonb end\n", replace: "'at', v_home)\n" },
  { arm: 'RESUME-IDEM', name: '[bench-resume] another file moved a pinned body', asOf: true, fn: 'public.hr_resume_has_inputs(uuid,integer,text,text)',
    find: 'coalesce(public.hr_bench_makes(p_user, p_slot, p_id), 1) >= 1', replace: 'coalesce(public.hr_bench_makes(p_user, p_slot, p_id), 1) >= 2' },
  { arm: 'RESUME-IDEM', name: '[bench-resume] a second apply moves a body back', asOf: true, fn: HR,
    find: '  v_ok := v_why is null;\n', replace: '  v_ok := v_why is null; -- a body the second apply will move back\n' },
  /* HUNT-ITINERARY (Tyler 2026-11-15; 2027-04-25-hunt-itinerary.sql): each rule of the choice, dropped. */
  { arm: 'ITINERARY', name: '[itinerary] the hunt\'s end goes back to the job whatever was picked', fn: HR,
    find: "  if v_c.runs = 'nothing' then\n", replace: '  if false then\n' },
  { arm: 'ITINERARY', name: '[itinerary] a training choice is never queued', fn: HR,
    find: "  elsif v_c.runs = 'training' then\n", replace: '  elsif false then\n' },
  { arm: 'ITINERARY', name: '[itinerary] a hunt carries the default, not its hero\'s choice', fn: AF,
    find: '  new.after_choice := coalesce(new.after_choice, v_def);\n', replace: '  new.after_choice := v_def;\n' },
  { arm: 'ITINERARY', name: '[itinerary] the player\'s Stop before Enter loses the bench\'s count', fn: LN,
    find: '      new.last_activity_left := old.active_left;\n      new.last_activity_stopped_at := now();\n',
    replace: '      new.last_activity_left := null;\n      new.last_activity_stopped_at := null;\n' },
  { arm: 'ITINERARY', name: '[itinerary] a run the engine finished is picked up', fn: LN,
    find: " and i.slot = old.slot and i.intent = 'set_activity:idle') then\n", replace: ' and i.slot = old.slot) then\n' },
  { arm: 'ITINERARY', name: '[itinerary] a started plan can be started again', fn: AT,
    find: "  if not found or v_s.after_done->>'state' is distinct from 'pending' then return null; end if;\n", replace: '  if not found then return null; end if;\n' },
  { arm: 'ITINERARY', name: '[itinerary] a hero who moved on is sent to the yard anyway', fn: AT,
    find: "        or coalesce((select ps.active_kind from public.player_state ps where ps.user_id = v_s.user_id and ps.slot = v_s.slot), 'gone') <> 'idle' then\n",
    replace: '        or false then\n' },
  /* (1080-job-busy-truth.sql §1: the hero idle at a trade job is refused at the yard's door by name; without it the start raises HRJ01
     under the sweep, which runs nothing and leaves the plan pending) */
  { arm: 'ITINERARY', name: '[itinerary] the yard\'s door does not see the trade job the player took', fn: 'public.hr_hunt_enter_check(uuid,integer,text,jsonb,integer,integer,boolean)',
    find: '  if exists (select 1 from public.trade_jobs j where j.user_id = p_uid and j.slot = p_slot and j.settled_at is null) then\n',
    replace: '  if false then\n' },
  { arm: 'ITINERARY', name: '[itinerary] the refusal does not say why', fn: AT,
    find: "    v_done := jsonb_build_object('state', 'waited', 'why', v_why, ", replace: "    v_done := jsonb_build_object('state', 'waited', 'why', 'no', " },
  { arm: 'ITINERARY', name: '[itinerary] a hunt the player left runs its choice', fn: HR,
    find: '  if p_end is null or not (v_event or coalesce((select r.resumes from public.hr_hunt_end_reasons r where r.reason = p_end), false)) then\n    return; end if;\n',
    replace: '  if p_end is null then\n    return; end if;\n' },
  { arm: 'ITINERARY', name: '[itinerary] the verb stores a skill no yard trains', fn: AS,
    find: "  if (v_c.runs = 'training' and not exists (select 1 from public.hr_training_grounds g where g.place = v_c.place and g.skill = p_skill))\n",
    replace: '  if (false)\n' },
  { arm: 'ITINERARY-PARTY', name: '[itinerary] every seat\'s hunt carries the default', fn: AF,
    find: '  new.after_choice := coalesce(new.after_choice, v_def);\n', replace: '  new.after_choice := v_def;\n' },
  { arm: 'ITINERARY-IDEM', name: '[itinerary] another file moved a pinned body', asOf: true, fn: LN,
    find: '      new.last_activity_stopped_at := now();\n', replace: '      new.last_activity_stopped_at := now(); -- moved\n' },
  { arm: 'ITINERARY-IDEM', name: '[itinerary] a second apply moves a body back', asOf: true, fn: AT,
    find: '  if v_done is null then\n', replace: '  if v_done is null then -- a body the second apply will move back\n' },
  { arm: 'NO-FIGHT', name: 'a no_fight end is proven before its minutes', fn: SS,
    find: "      when 'no_fight' then v_end_at >= v_s.hunt_from + make_interval(mins => public.hr_hunt_limit('no_fight_min'))\n", replace: "      when 'no_fight' then true\n" },
  { arm: 'NO-FIGHT', name: 'a no_fight end is proven with a kill in its window', fn: SS,
    find: "and jsonb_typeof(l.meta->'kills') = 'number' and (l.meta->>'kills')::numeric > 0)", replace: "and false)" },
  { arm: 'NO-KILLS', name: 'a no_kills end is proven before its minutes (1096-no-kills.sql)', fn: SS,
    find: "      when 'no_kills' then v_end_at >= v_s.hunt_from + make_interval(mins => public.hr_hunt_limit('no_kill_min'))\n", replace: "      when 'no_kills' then true\n" },
  { arm: 'NO-KILLS', name: 'a no_kills end is proven with a kill in its window (1096-no-kills.sql)', fn: SS,
    find: "      when 'no_kills' then v_end_at >= v_s.hunt_from + make_interval(mins => public.hr_hunt_limit('no_kill_min'))\n                           and not exists", replace: "      when 'no_kills' then v_end_at >= v_s.hunt_from + make_interval(mins => public.hr_hunt_limit('no_kill_min'))\n                           and true or not exists" },
  { arm: 'VALUE', name: 'a heals_out end is proven on a full bag', fn: SS,
    find: "      when 'heals_out' then not exists (select 1 from public.hunt_bag b join public.hr_hunt_supplies p on p.item_id = b.item_id",
    replace: "      when 'heals_out' then true or not exists (select 1 from public.hunt_bag b join public.hr_hunt_supplies p on p.item_id = b.item_id" },
  { arm: 'TICK-0', name: 'the cron queues its hunts body with no selectors', fn: 'public.hr_tick_cron_run()',
    find: "'hunts', v_hb.sel)::text);", replace: "'hunts', '[]'::jsonb)::text);" },
  /* SETTLE-COST (2027-02-02-settle-cost.sql): each engine input the lean member state carries, dropped or re-derived. */
  { arm: 'MEMBER-STATE', name: '[settle-cost] the lean state skips the HP clamp', fn: 'public.hr_hunt_member_state(uuid,integer)',
    find: "'hp', least(v_st.hp, (v_vit->>'max_hp')::int),", replace: "'hp', v_st.hp," },
  { arm: 'MEMBER-STATE', name: '[settle-cost] the lean state forgets today\'s deaths', fn: 'public.hr_hunt_member_state(uuid,integer)',
    find: "and pp.period_key = public.hr_utc_day_key(now())), 0)),", replace: "and pp.period_key = 'never'), 0))," },
  { arm: 'MEMBER-STATE', name: '[settle-cost] the lean state drops the carried XP remainder', fn: 'public.hr_hunt_member_state(uuid,integer)',
    find: "jsonb_build_object('xp', xp, 'frac', xp_frac)", replace: "jsonb_build_object('xp', xp)" },
  { arm: 'MEMBER-STATE', name: '[settle-cost] the lean state reads the hero\'s own gold, not the account purse', fn: 'public.hr_hunt_member_state(uuid,integer)',
    find: "'gold', coalesce((select w.gold from public.account_wallet w where w.user_id = p_user), 0),", replace: "'gold', 0," },
  { arm: 'MEMBER-STATE', name: '[bag full] the lean state drops the bag\'s cap (the engine hunts a full bag on)', fn: 'public.hr_hunt_member_state(uuid,integer)',
    find: "      'bank_cap', v_st.bank_cap,\n", replace: '' },
];

/* SQL mutants: planted in a migration's TEXT; its own §4 must refuse each. The
   C2 settle file's are kept verbatim (its self-check is the proof that applied it). */
const SQL_MUTANTS = [
  /* lane/watched-stamp (1060-watched-stamp.sql): the file's §4 refuses a section that names a hero being watched, and a return's ask
     that drops the absence's mark. */
  { file: '1060-watched-stamp.sql', name: '[watched stamp] the section names the fresh mark of a hero being watched',
    find: '  if w.at <= now() - public.hr_hunt_watch_gap() then\n    return case', replace: '  if true then\n    return case' },
  { file: '1060-watched-stamp.sql', name: '[watched stamp] the return\'s ask drops the absence\'s mark',
    find: '     set away = case when w.at <= now() - public.hr_hunt_watch_gap()\n', replace: '     set away = case when false\n' },
  /* play-fix-state 2026-11-28 (§4 g): a one-ask peek must end no absence, in the note and in the section */
  { file: '1060-watched-stamp.sql', name: '[watched stamp] a peek ends the absence (the note)',
    find: '                     then case when w.away is not null and w.back is not null and w.at - w.back < public.hr_hunt_watch_gap() then w.away else w.mark end',
    replace: '                     then w.mark' },
  { file: '1060-watched-stamp.sql', name: '[watched stamp] a peek ends the absence (the section)',
    find: '    return case when w.away is not null and w.back is not null and w.at - w.back < public.hr_hunt_watch_gap() then w.away else w.mark end;',
    replace: '    return w.mark;' },
  /* lane/c-hunt-report FB-7 (1053-hunt-report.sql): the file's §5 refuses a shape check that lets an unnamed key (or the database's own
     `dry`) through from the edge, a fold that forgets a window's close calls, and a fold that keeps the later of two equal falls. */
  { file: '1053-hunt-report.sql', name: '[hunt report] the edge may propose any key', find: '      else return false;\n    end case;', replace: '      else null;\n    end case;' },
  { file: '1053-hunt-report.sql', name: '[hunt report] the fold keeps only the newer close calls', find: "    'close', nullif(coalesce((a->>'close')::bigint, 0) + coalesce((b->>'close')::bigint, 0), 0),", replace: "    'close', nullif(coalesce((b->>'close')::bigint, 0), 0)," },
  { file: '1053-hunt-report.sql', name: '[hunt report] a tie keeps the later blow', find: "and (b->'low'->>'at')::bigint < (a->'low'->>'at')::bigint) then b->'low'", replace: "and (b->'low'->>'at')::bigint > (a->'low'->>'at')::bigint) then b->'low'" },
  /* lane/a-analyzer-coins (2026-11-18): the file's §2 refuses an analyzer that leaves the cover sale out of either figure. */
  { file: '2027-05-15-analyzer-cover-coins.sql', name: '[analyzer coins] the coins leave out the loot sold to pay the store', find: '  v_coins := v_coins + v_cover;\n', replace: '' },
  { file: '2027-05-15-analyzer-cover-coins.sql', name: '[analyzer coins] the loot value prices the units sold to pay the store', find: ' - floor(coalesce((v_covered->>l.key)::numeric, 0))', replace: '' },
  /* lane b-spell-content (2026-10-23): the old rune ladder's cut journals every holding it takes, and the slot vocabulary
     offers Pestilence's mark. */
  { file: '2027-01-13-rune-ladder-cut.sql', name: '[spell-content] a worn old rune is cut unjournalled', find: "  select user_id, slot, 'admin', 'item_cut', p_item, -1,\n         jsonb_build_object('from', 'equipment', 'equip_slot', equip_slot, 'why', 'rune ladder cut 2026-10-23')\n    from d;",
    replace: "  select user_id, slot, 'admin', 'item_cut', p_item, -1,\n         jsonb_build_object('from', 'equipment', 'equip_slot', equip_slot, 'why', 'rune ladder cut 2026-10-23')\n    from d where false;" },
  { file: '2027-01-13-spell-content.sql', name: '[spell-content] a condition cannot name Pestilence\'s mark', find: "array['bleed', 'sickness']::text[])", replace: "array['bleed']::text[])" },
  { file: '2027-01-13-spell-content.sql', name: '[spell-content] a heal cannot be aimed at yourself', find: "0, 100, array['lowest', 'self', 'tank', 'melee_dps', 'ranger', 'mage', 'healer']::text[], false, '{}'::text[]),\n  ('ally_mana_pct'",
    replace: "0, 100, array['lowest', 'tank', 'melee_dps', 'ranger', 'mage', 'healer']::text[], false, '{}'::text[]),\n  ('ally_mana_pct'" },
  /* LEAVE TOGETHER: the file's own §4 refuses each. */
  { file: '2026-12-18-party-leave-together.sql', name: '[leave together] the box defaults off',
    find: 'add column if not exists party_leave_together boolean not null default true;', replace: 'add column if not exists party_leave_together boolean not null default false;' },
  { file: '2026-12-18-party-leave-together.sql', name: '[leave together] the set is not rate-gated',
    find: "  if not public.hr_rpc_gate('party') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;\n  update public.player_state set party_leave_together",
    replace: '  update public.player_state set party_leave_together' },
  { file: '2026-12-18-party-leave-together.sql', name: '[leave together] a replayed key sets the box again (not idempotent)',
    find: '  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, c_verb);\n  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;\n  if not public.hr_rpc_gate',
    replace: '  if not public.hr_rpc_gate' },
  { file: '2026-12-18-party-leave-together.sql', name: '[leave together] the set is not journalled',
    find: "  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)\n    values (v_uid, p_idem, p_slot, c_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;\n  return v_r;\nend $$;\nrevoke execute on function public.hr_party_leave_together_set(int, boolean, uuid) from public;",
    replace: "  return v_r;\nend $$;\nrevoke execute on function public.hr_party_leave_together_set(int, boolean, uuid) from public;" },
  { file: '2026-12-18-party-leave-together.sql', name: '[leave together] a cascade end is proven on any box',
    find: "      when 'party_member_left' then coalesce((select ps.party_leave_together from public.player_state ps\n                                               where ps.user_id = p_user and ps.slot = p_slot), false)",
    replace: "      when 'party_member_left' then true" },
  { file: '2026-12-18-party-leave-together.sql', name: '[leave together] a death is proven on any box',
    find: "      when 'party_member_died' then coalesce((select ps.party_leave_together from public.player_state ps\n                                               where ps.user_id = p_user and ps.slot = p_slot), false)",
    replace: "      when 'party_member_died' then true" },
  { file: '2026-10-22-hunt-sessions-settle.sql', name: '[C2 §10] the value half is not stamped with the session', find: "    perform set_config('hr.hunt_session', p_session::text, true);\n    v_a := public.hr_apply(", replace: '    v_a := public.hr_apply(' },
  { file: '2026-10-22-hunt-sessions-settle.sql', name: '[C2 §10] a refused session half leaves the value half written', find: "  exception when sqlstate 'HR000' then\n    get stacked diagnostics", replace: "  exception when sqlstate 'XX999' then\n    get stacked diagnostics" },
  { file: '2026-10-22-hunt-sessions-settle.sql', name: '[C2 §10] the fence guards only combat accrue rows', find: "  for each row when (new.intent = 'accrue' and new.kind <> 'worker')", replace: "  for each row when (new.kind = 'combat' and new.intent = 'accrue')" },
  { file: '2026-10-22-hunt-sessions-settle.sql', name: '[C2 §10] the hunt clock keeps microseconds', find: 'create trigger hr_hunt_clock_ms before insert or update on public.hunt_sessions', replace: 'create trigger hr_hunt_clock_ms before delete on public.hunt_sessions' },
  { file: '2026-10-23-character-premium.sql', name: 'the premium writer is client-executable', find: "revoke execute on function public.hr_premium_grant(uuid, int, timestamptz, text) from anon, authenticated, service_role;",
    replace: "revoke execute on function public.hr_premium_grant(uuid, int, timestamptz, text) from anon, service_role;\ngrant execute on function public.hr_premium_grant(uuid, int, timestamptz, text) to authenticated;" },
  { file: '2026-10-23-character-premium.sql', name: 'a lapse eats banked stamina', find: "    v_ms := greatest(v_ms, least(v_free, v_ms + floor(extract(epoch from (p_at - v_sat)) * 1000)::bigint));",
    replace: "    v_ms := least(v_free, v_ms + floor(extract(epoch from (p_at - v_sat)) * 1000)::bigint);" },
  { file: '2026-10-23-premium-login-reward.sql', name: 'a free character claims the login reward', find: "  if not public.hr_premium_active(v_uid, p_slot, now()) then\n    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'premium_required')); end if;",
    replace: '' },
  { file: '2026-10-23-premium-login-reward.sql', name: 'a missed day resets the count', find: "  update public.player_state set login_days = login_days + 1, version = version + 1, updated_at = now()",
    replace: "  update public.player_state set login_days = case when exists (select 1 from public.player_progress pp where pp.user_id = v_uid and pp.slot = p_slot and pp.kind = 'daily' and pp.key = 'login' and pp.period_key = public.hr_utc_day_key(now() - interval '1 day')) then login_days + 1 else 1 end, version = version + 1, updated_at = now()" },
  { file: '2026-10-23-hunt-settings-options.sql', name: 'an out-of-range distance is clamped, not refused', find: "         or (v_v #>> '{}')::numeric > public.hr_hunt_limit(v_o.limit_key || '_max') then",
    replace: "         or false then" },
  { file: '2026-10-23-hunt-settings-options.sql', name: 'a C2 supply slot is saved on the bar', find: "    if jsonb_typeof(v_e) <> 'string' or not exists (select 1 from public.hr_hunt_abilities a where a.ability_id = v_e #>> '{}') then",
    replace: "    if jsonb_typeof(v_e) = 'number' then" },
  { file: '2026-12-17-beta-premium.sql', name: 'the premium section reads the column under the beta switch (install)', find: "    'active', a.prem,",
    replace: "    'active', coalesce(ps.premium_until > now(), false)," },
  { file: '2026-12-17-beta-premium.sql', name: 'the beta switch is client-writable', find: "on conflict (key) do nothing;\n",
    replace: "on conflict (key) do nothing;\ngrant update on public.hr_flags to authenticated;\n" },
  { file: '2026-10-23-hunt-analyzer-v2.sql', name: 'a free character reads the analyzer (install)', find: "  if not public.hr_premium_active(v_uid, p_slot, now()) then\n    return public.hr_note_rejection('hunt_analyzer', p_slot, jsonb_build_object('ok', false, 'error', 'premium_required')); end if;",
    replace: '' },
  { file: '1680-world-save-room.sql', name: 'the table keeps the old world bound', find: '  if not exists (select 1 from pg_constraint c where', replace: '  if false and not exists (select 1 from pg_constraint c where' },
  { file: '2026-10-23-hunt-world-state.sql', name: 'the world column has no byte bound', find: "    || 'world_swing >= 0 and (world is null or (octet_length(world) <= %s and world ~ ''^\\{'')))',",
    replace: "    || 'world_swing >= 0 and (world is null or (octet_length(world) <= %s * 1000 and world ~ ''^\\{'')))'," },
  { file: '2026-10-23-hunt-world-state.sql', name: 'the instance settle is client-executable', find: "revoke execute on function public.hr_hunt_apply_instance(uuid, bigint, jsonb, jsonb, uuid, int) from anon, authenticated, service_role, hr_tick;",
    replace: "revoke execute on function public.hr_hunt_apply_instance(uuid, bigint, jsonb, jsonb, uuid, int) from anon, service_role, hr_tick;\ngrant execute on function public.hr_hunt_apply_instance(uuid, bigint, jsonb, jsonb, uuid, int) to authenticated;" },
  { file: '2026-10-23-hunt-party.sql', name: 'a party takes a fifth member', find: "  if (select count(*) from public.hunt_party_members m where m.party_id = p_party) >= v_p.max_size then",
    replace: "  if (select count(*) from public.hunt_party_members m where m.party_id = p_party) > v_p.max_size then" },
  { file: '2027-02-02-settle-cost.sql', name: '[settle-cost] the lean member state skips the HP clamp', find: "      'hp', least(v_st.hp, (v_vit->>'max_hp')::int),",
    replace: "      'hp', v_st.hp," },
  { file: '2027-02-02-settle-cost.sql', name: '[settle-cost] hr_apply builds the envelope inside an instance settle anyway', find: "E'    v_out := case when current_setting(''hr.frame_defer'', true) = ''instance''\\n'",
    replace: "E'    v_out := case when current_setting(''hr.frame_defer'', true) = ''never''\\n'" },
  { file: '2027-02-02-settle-cost.sql', name: '[settle-cost] the lean member state is engine-executable', find: "      execute format('revoke all on function public.hr_hunt_member_state(uuid, integer) from %I', v_role); end if;",
    replace: "      execute format('grant execute on function public.hr_hunt_member_state(uuid, integer) to %I', v_role); end if;" },
  { file: '2026-10-23-hunt-party.sql', name: 'a groundless hunt is entered', find: "  if not exists (select 1 from public.hr_hunt_grounds g where g.hunt_id = p_hunt) then\n    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_ground')); end if;\n  if p_preset is null",
    replace: '  if p_preset is null' },
  /* lane c-bench-resume (Tyler 2026-11-15): 2027-04-24-bench-resume.sql's §6 refuses each rule of the count, dropped. */
  { file: '2027-04-24-bench-resume.sql', name: '[bench-resume] §6: the count at Enter ignores the stock',
    find: '                          coalesce(public.hr_bench_makes(p_user, p_slot, p_id), 100000)) as n) x)\n', replace: '                          100000::bigint) as n) x)\n' },
  { file: '2027-04-24-bench-resume.sql', name: '[bench-resume] §6: a resumed bench has no count',
    find: '           active_left = v_left,\n', replace: '           active_left = null,\n' },
  { file: '2027-04-24-bench-resume.sql', name: '[bench-resume] §6: a client can run the resume',
    find: 'revoke all on function public.hr_hunt_resume(uuid, integer, uuid, text, bigint) from public, anon, authenticated, service_role;\n',
    replace: 'grant execute on function public.hr_hunt_resume(uuid, integer, uuid, text, bigint) to authenticated;\n' },
  { file: '2027-04-24-bench-resume.sql', name: '[bench-resume] §6: a bench stopped before the hunt is picked up',
    find: '      when old.active_id is not null and old.active_kind = new.last_activity_kind and old.active_id = new.last_activity_id\n      then public.hr_activity_left(old.user_id, old.slot, old.active_kind, old.active_id, old.active_left) end;\n',
    replace: '      when true then public.hr_activity_left(new.user_id, new.slot, new.last_activity_kind, new.last_activity_id, old.active_left) end;\n' },
  { file: '2027-04-24-bench-resume.sql', name: '[bench-resume] §6: the restated settle never calls the resume',
    find: "  perform public.hr_hunt_resume(p_user, p_slot, p_session, v_h->>'ended', v_ev0);\n", replace: '' },
  { file: '2027-04-24-bench-resume.sql', name: '[bench-resume] §6: a hunt the player left resumes the bench',
    find: '  if p_end is null or not coalesce((select r.resumes from public.hr_hunt_end_reasons r where r.reason = p_end), false) then\n    return; end if;\n',
    replace: '  if p_end is null then\n    return; end if;\n' },
  { file: '2027-04-24-bench-resume.sql', name: '[bench-resume] §6: a change of ground forgets the job',
    find: "  if new.active_kind = 'combat' and old.active_kind is distinct from 'combat' then\n", replace: "  if new.active_kind = 'combat' then\n" },
  { file: '2027-04-24-bench-resume.sql', name: '[bench-resume] §6: a bench with no count left may start',
    find: "    when p_left is null then jsonb_build_object('ok', false, 'why', 'no_count')\n", replace: '' },
  { file: '2027-04-24-bench-resume.sql', name: '[bench-resume] §6: a job above the hero\'s level is picked up',
    find: "                                  where sk.user_id = p_user and sk.slot = p_slot and sk.skill_id = a.req_skill), 1) < a.req_lv) then\n    v_why := 'level';\n",
    replace: "                                  where sk.user_id = p_user and sk.slot = p_slot and sk.skill_id = a.req_skill), 1) < 0) then\n    v_why := 'level';\n" },
  /* lane c-hunt-itinerary (Tyler 2026-11-15): 2027-04-25-hunt-itinerary.sql's §8 refuses each rule of the choice, dropped. */
  { file: '2027-04-25-hunt-itinerary.sql', name: '[itinerary] §8: the verb stores a skill no yard trains',
    find: "  if (v_c.runs = 'training' and not exists (select 1 from public.hr_training_grounds g where g.place = v_c.place and g.skill = p_skill))\n", replace: '  if (false)\n' },
  { file: '2027-04-25-hunt-itinerary.sql', name: '[itinerary] §8: a client can run the start',
    find: "    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);\n",
    replace: "    execute format('grant execute on function %s to authenticated', v_sig);\n" },
  { file: '2027-04-25-hunt-itinerary.sql', name: '[itinerary] §8: no hunt carries a choice',
    find: 'create trigger hr_hunt_after_freeze before insert on public.hunt_sessions\n  for each row execute function public.hr_hunt_after_freeze();\n', replace: '' },
  { file: '2027-04-25-hunt-itinerary.sql', name: '[itinerary] §8: a run the engine finished is picked up',
    find: " and i.slot = old.slot and i.intent = 'set_activity:idle') then\n", replace: ' and i.slot = old.slot) then\n' },
  { file: '2027-04-25-hunt-itinerary.sql', name: '[itinerary] §8: the player\'s Stop loses the count',
    find: '      new.last_activity_left := old.active_left;\n      new.last_activity_stopped_at := now();\n',
    replace: '      new.last_activity_left := null;\n      new.last_activity_stopped_at := null;\n' },
  { file: '2027-04-25-hunt-itinerary.sql', name: '[itinerary] §8: a started plan can be started again',
    find: "  if not found or v_s.after_done->>'state' is distinct from 'pending' then return null; end if;\n", replace: '  if not found then return null; end if;\n' },
  { file: '2027-04-25-hunt-itinerary.sql', name: '[itinerary] §8: a hunt the player left runs its choice',
    find: '  if p_end is null or not coalesce((select r.resumes from public.hr_hunt_end_reasons r where r.reason = p_end), false) then\n    return; end if;\n',
    replace: '  if p_end is null then\n    return; end if;\n' },
  { file: '2027-04-25-hunt-itinerary.sql', name: '[itinerary] §8: wait in town goes back to the job',
    find: "  if v_c.runs = 'nothing' then\n", replace: '  if false then\n' },
  { file: '2027-04-25-hunt-itinerary.sql', name: '[itinerary] §8: a stopped bench is the job for ever',
    find: "           and old.last_activity_stopped_at >= now() - make_interval(secs => (select r.job_grace_s from public.hr_hunt_after_rule r where r.id))\n      then public.hr_activity_left(old.user_id, old.slot, old.last_activity_kind, old.last_activity_id, old.last_activity_left) end;\n",
    replace: "           and true\n      then public.hr_activity_left(old.user_id, old.slot, old.last_activity_kind, old.last_activity_id, old.last_activity_left) end;\n" },
];

/* PIN THE DICE: a fixed PRNG secret and a counting gen_random_uuid, so the same
   fixture rolls the same swings on every run and every mutant. */
async function pinDice(db) {
  await db.query(`update public.hr_server_secrets set secret = sha256(convert_to('hunt-sessions-settle:fixed-prng:2', 'utf8')) where name = 'prng'`);
  /* THE CANARY: a body planned on the built-ins BEFORE the pin, read the way hr_hunt_settle_session reads its fold bound. */
  await db.exec(`create sequence if not exists public.hr_test_uuid_seq;
    create function pg_temp.hr_pin_canary() returns jsonb language plpgsql as
      $f$ declare v_at timestamptz := now(); v_id uuid := gen_random_uuid(); begin return jsonb_build_object('at', v_at, 'id', v_id); end $f$;`);
  const [seq] = await q(db, 'select last_value::text as v, is_called as c from public.hr_test_uuid_seq');
  await db.query('select pg_temp.hr_pin_canary()');
  await db.exec(`create or replace function pg_catalog.gen_random_uuid() returns uuid language sql volatile as
      $f$ select ('00000000-0000-4000-8000-' || lpad(to_hex(nextval('public.hr_test_uuid_seq')), 12, '0'))::uuid $f$;
    /* AN ARM CAN PIN THE SERVER CLOCK (hr.test_now, one transaction); unpinned, now() is what it always is. Installed once,
       here and not in the arm: a plan inlines a built-in's body and a rollback does not invalidate that plan. */
    create or replace function pg_catalog.now() returns timestamptz language sql stable as
      $f$ select coalesce(nullif(current_setting('hr.test_now', true), '')::timestamptz, transaction_timestamp()) $f$;`);
  /* ...AND THE PIN MUST REACH EVERY PLAN (rehearsal 41600804145; tests/core-loop.mjs found the same cause 10-22). A COLD boot is the
     backend that applied the chain: its §4 self-checks already planned the settle on the built-ins, and the plan cache tracks no
     dependency on a built-in. BOTH-PATH-MIDNIGHT's settle then took its fold bound from the REAL now() - 25 h, past its pinned death
     row since 11-01 00:01 UTC: `end_not_proven`, on a cold boot only. Drop every cached plan; the canary proves it, on any boot. */
  await db.exec('discard plans');
  await db.query(`select set_config('hr.test_now', '2000-01-01T00:00:00Z', false)`);
  const canary = await one(db, 'select pg_temp.hr_pin_canary()');
  await db.query(`select set_config('hr.test_now', '', false)`);
  await db.query(`select setval('public.hr_test_uuid_seq', $1::bigint, $2::boolean)`, [seq.v, seq.c]);
  await db.exec('drop function pg_temp.hr_pin_canary()');
  if (Date.parse(canary.at) !== Date.UTC(2000, 0, 1) || !String(canary.id).startsWith('00000000-0000-4000-8000-')) {
    throw new Error(`harness: the pinned clock and dice never reached a body planned before them: ${JSON.stringify(canary)}`);
  }
}
const rewindDice = (db) => db.query(`select setval('public.hr_test_uuid_seq', 1000, false)`);
function e2harness(msg) { return /patch anchor matched|produced identical SQL|did not land verbatim/.test(msg); }

/* ONE PROCESS A SLICE OF THE ENGINE MUTANTS (next run 45189052837, db-replay-10). Each engine mutant imports a whole copy of
   src/core, src/data and the edge (ES modules never unload): 147 copies in one process reached V8's 2 GB heap on GitHub ("Ineffective
   mark-compacts near heap limit") the moment the engine and the catalogues grew. A child process boots its own replay, scores
   JS_SLICE mutants and exits, so a heap holds at most one slice's copies; the parent never imports a copy and runs the database and
   chain mutants (one module graph, the repo's) on its own replay. The verdict of every mutant is the one it had in one process. */
const JS_SLICE = 30;
function jsMutantsInChildren(count, pick) {
  let bad = 0;
  for (let a = 0; a < count; a += JS_SLICE) {
    const part = a + ':' + Math.min(count, a + JS_SLICE);
    const r = spawnSync(process.execPath, [...process.execArgv, fileURLToPath(import.meta.url), '--mutate', '--js-part=' + part,
      ...(pick ? ['--mutant=' + pick] : []), ...(CLOSED ? ['--closed'] : [])], { encoding: 'utf8', maxBuffer: 1e9 });
    if (r.stdout) process.stdout.write(r.stdout);
    if (r.stderr) process.stderr.write(r.stderr);
    const said = /js-part \d+:\d+: (\d+) mutant\(s\) survived/.exec(String(r.stdout || ''));
    if (said && (r.status === 0 || r.status === 1)) { bad += Number(said[1]); continue; }
    console.error(`✗ HARNESS: the engine mutants ${part} exited ${r.status}${r.signal ? ' (' + r.signal + ')' : ''} without a verdict`);
    bad += Number(part.split(':')[1]) - a;
  }
  return bad;
}

async function main() {
  const { bootReplay, LAST_PATCHED } = await import('./schema-replay.mjs');
  const pick = (process.argv.find((a) => a.startsWith('--mutant=')) || '').slice(9);
  const picked = (list) => list.filter((m) => !pick || m.name.includes(pick));
  const jsPart = (process.argv.find((a) => a.startsWith('--js-part=')) || '').slice(10);
  /* the engine mutants first, each slice in its own process, before this one boots a replay of its own */
  const jsBad = MUTATE && !jsPart ? jsMutantsInChildren(picked(MUTANTS).length, pick) : 0;
  let db;
  try { ({ db } = await bootReplay(CLOSED ? { keepClosed: true } : undefined)); await plantFuelRuns(db); } catch (e) {
    console.error(`✗ the chain would not replay: ${String(e.message).slice(0, 600)}`);
    process.exit(1);
  }
  await pinDice(db);
  if (MUTATE) {
    let bad = jsBad;
    const [ja, jb] = jsPart ? jsPart.split(':').map(Number) : [0, 0];
    for (const m of picked(MUTANTS).slice(ja, jb)) {
      const dir = mkdtempSync(join(tmpdir(), 'hr-s1-'));
      const offDef = m.dbOff ? String(await one(db, `select pg_get_functiondef($1::regprocedure)`, [m.dbOff.fn])).split(String.fromCharCode(13)).join('') : null;
      try {
        if (offDef) {
          if (offDef.split(m.dbOff.find).length !== 2) { console.error(`✗ mutant "${m.name}": dbOff anchor not found exactly once`); bad++; continue; }
          await db.exec(offDef.replace(m.dbOff.find, () => m.dbOff.replace));
        }
        for (const d of ['src/core', 'src/data', FN]) cpSync(join(ROOT, d), join(dir, d), { recursive: true });
        cpSync(join(ROOT, 'src/build-info.js'), join(dir, 'src/build-info.js'));
        const p = join(dir, m.file);
        const src = readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
        if (src.split(m.from).length !== 2) { console.error(`✗ mutant "${m.name}": marker not found exactly once in ${m.file}`); bad++; continue; }
        writeFileSync(p, src.replace(m.from, () => m.to));
        const res = await runArms(dir, db, [m.arm]);
        if (res[m.arm] && res[m.arm].length) console.log(`✓ ${m.arm} goes red on: ${m.name}`);
        else { console.error(`✗ ${m.arm} stayed GREEN on: ${m.name}`); bad++; }
      } finally { if (offDef) await db.exec(offDef); rmSync(dir, { recursive: true, force: true }); }
    }
    if (jsPart) { console.log(`hunt-sessions-settle --mutate js-part ${jsPart}: ${bad} mutant(s) survived`); process.exit(bad ? 1 : 0); }
    for (const m of picked(DB_MUTANTS)) {
      const def = String(await one(db, `select pg_get_functiondef($1::regprocedure)`, [m.fn])).split(String.fromCharCode(13)).join('');
      if (def.split(m.find).length !== 2) { console.error(`✗ db mutant "${m.name}": anchor not found exactly once`); bad++; continue; }
      if (m.asOf) AS_OF_PLANT = { fn: m.fn, find: m.find, replace: m.replace, missed: false };
      else await db.exec(def.replace(m.find, () => m.replace));
      try {
        const res = await runArms(ROOT, db, [m.arm]);
        if (AS_OF_PLANT && AS_OF_PLANT.missed) { console.error(`✗ db mutant "${m.name}": anchor not in the body as of its arm's file`); bad++; }
        else if (res[m.arm] && res[m.arm].length) console.log(`✓ ${m.arm} goes red on: ${m.name}`);
        else { console.error(`✗ ${m.arm} stayed GREEN on: ${m.name}`); bad++; }
      } finally { AS_OF_PLANT = null; await db.exec(def); }
    }
    for (const m of picked(SQL_MUTANTS)) {
      let refused = null;
      try { await bootReplay({ patches: new Map([[m.file, [[m.find, m.replace]]]]), upTo: LAST_PATCHED }); }
      catch (e) { refused = String(e.message); }
      if (refused && !e2harness(refused)) console.log(`✓ the §4 of ${m.file} refuses: ${m.name}`);
      else { console.error(`✗ ${m.file} applied: ${m.name}${refused ? ' (' + refused.slice(0, 200) + ')' : ''}`); bad++; }
    }
    const total = picked(MUTANTS).length + picked(DB_MUTANTS).length + picked(SQL_MUTANTS).length;
    console.log(bad ? `hunt-sessions-settle --mutate: ${bad} mutant(s) survived` : `hunt-sessions-settle --mutate: all ${total} mutants killed`);
    process.exit(bad ? 1 : 0);
  }
  const onlyArg = process.argv.find((a) => a.startsWith('--only='));
  const res = await runArms(ROOT, db, onlyArg ? onlyArg.slice(7).split(',') : undefined);
  let bad = 0;
  for (const [name, problems] of Object.entries(res)) {
    if (problems && problems.length) { bad++; for (const p of problems) console.error(`✗ ${name}: ${p}`); }
    else console.log(`✓ ${name}`);
  }
  console.log(bad ? `hunt-sessions-settle: ${bad} arm(s) red` : `hunt-sessions-settle: all ${Object.keys(res).length} arms green`);
  process.exit(bad ? 1 : 0);
}

/* The PGlite harness, for tests/envelope-contract.mjs (the real projections fed to the client's readers). */
export const HARNESS = Object.freeze({ ROOT, UIDS, STRONG, DOOMED, mixedRow, loadEdge, pinDice, hunter, character, settleTo, run, ticksOf,
  one, q, inTx, makeExec, groundsOf, snapshot, canon, firstDiff, betaSecondApply });

if (isMain(import.meta.url)) main();
