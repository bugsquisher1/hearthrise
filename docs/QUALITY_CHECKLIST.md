# Quality Checklist: when work is actually done

Read this before reporting a feature, content batch or UI change as done. It adds to the CLAUDE.md gates (lane-done, GitHub, the visual and play gates) and never replaces them. Every line is pass, fail, or "not checked", and every pass names its evidence: a screenshot path, a test or guard name with its exit code, a vitals or analyzer number, or a played step. A line with no evidence counts as "not checked". (Tyler, 2026-10-14.)

## 1. The pass/fail gate (every substantial change)
| # | Check | Evidence |
|---|---|---|
| 1 | It works: the happy path is played, the edge cases are named and tried | play log / test name |
| 2 | It's server-true: every actionable number comes from the envelope and survives a reload | reload repro |
| 3 | It fits the systems: there's a source and a consumer, catalogue-coherence is green | guard exit code |
| 4 | It reads: text is ≥ the minimum size, it's readable at 922×423 and desktop, there's a clear next action | screenshots read |
| 5 | It's consistent: tokens only, the house icon style, no mixed pixel scales, no blur (`ART_DIRECTION.md`) | screenshots read |
| 6 | It's original: no banned filler names, no copied layout, it passes the `DESIGN_STANDARDS.md` §4 purpose test | brief answer |
| 7 | It's balanced: any number change is backed by a sim, the analyzer or vitals, or is marked unverified | numbers |
| 8 | It's safe: no regression in the touched screens + combat + inventory, the error states have been seen | screenshots / tests |

### The self-review (every lane that touched a word or a window, before LANE DONE)
The checks (`plain-words`, `read-receipts`, `window-rules`) catch what a machine can. These are the rest. Open each window you touched in the real game at 1440×900 and 844×390, look at the picture, and answer in the `LANE DONE:` commit. A "no" is fixed before handover, never noted for later.
1. Every new line follows `CLAUDE.md` §11: standard MMORPG terms, label/value rows where a sentence would narrate, no pronouns in labels, personality only in names and lore. Read aloud by an experienced RPG player, it sounds like a professionally made game.
2. A player who has never seen this window knows what it is for and what to press next within three seconds.
3. I took one thing away, or I can say why nothing can go.
4. Nothing here explains itself. If a control needs a sentence beside it, the control is wrong.
5. Every press answers at once, and everything that is off says why where the player is looking.
6. It looks like the window beside it: same spacing, same head, same buttons, and nothing is there only to fill space.
7. I tried it as a new hero with nothing, as a busy hero with everything, and with the longest name that fits.
8. Somebody who didn't make it has looked at the picture and read the words.

The report says, in separate lists: **done and verified**, **done and not verified**, **assumptions**. "Production-ready" is never written without lines 1–8 carrying evidence.

## 2. The review score (art-director and game-designer reviews only)
Score only things that were looked at or played. Each score gets one line of evidence. Mediocre is 5, not 8.

| Category | Weight |
|---|---|
| Visual consistency | 20% |
| Originality | 20% |
| Readability | 15% |
| Game feel | 15% |
| Purposeful design | 15% |
| Polish | 15% |

The internal target is ≥ 85% with no category below 7. The score is a review signal, not proof of readiness. A builder never scores their own work: the score comes from an independent review pass.

## 3. Fresh-eyes playtest (humans only)
Generated reports never substitute for real players. When Tyler brings new players (Discord), watch or ask them without hints:
1. Where would you go to hunt, and why there?
2. How do you set up how your hero fights?
3. How do you put on better gear?
4. How would you earn more XP, or more gold?
5. What does the bestiary give you?
6. What's the next thing you're trying to do?

Log each answer as understood / confused / wrong on the priority board. A confused answer is a clarity bug.

## 4. The play session (one before every release goes live, Tyler 2026-12-25)
Tests answer "does it work". This answers "is it annoying". One person or agent plays the exact release build for a few hours of hunting, as someone who has played for weeks, and fixes what gets in the way. Set it up with `tools/qa/fastforward/ready.mjs` (the world), `midgame.mjs` (a lived-in party) and `play.mjs` (the player); each file's header says how. Never on a real account.

**After every action, ask five things.** What am I deciding now? Is what I need for that on this screen? What is still showing that I already dealt with? What did the game not tell me? What took more clicks than it should?

**Do each of these, and do it twice.** Most faults show the second time, when the game remembers something the player has since changed.
1. Hunt on Bold at the deepest Depth for two hours with the page open. Read the Hunt Report to the end.
2. Open every Seal. Compare each piece on all four heroes, then equip one, sell one, store one and give one away. Go back to the report: what you dealt with is gone.
3. Change a weapon by hand, save it as a second loadout, and start the same hunt again. Every hero goes in wearing what it wore in town.
4. Count what Hunt Preparation says will be equipped. Count what Start equipped.
5. Press Sell Spare Gear, then look for what it left.
6. Spend Talent Points on every hero that has them, coming from the notice and from the menu.
7. Start a job, take a harvest, buy food, craft something, and use it in the next hunt.
8. Change hunting ground. Let one hero run out of supplies. Let one die.
9. Close the page during a hunt, come back eight hours later, and say in one sentence what happened. Reload in the middle of something.
10. Play whatever this release adds from the Shop or the first drop to the report, not only on its own screen.
11. Look at every window you opened at 1366x768 and 1920x1080 too, and once with the window short.

**Then.** Rank what you found by how often a player meets it. Fix the clear ones, each with a test that fails without the fix. Bring Tyler only what changes how the game plays. Write down what was played, what was not, and the build's commit.
