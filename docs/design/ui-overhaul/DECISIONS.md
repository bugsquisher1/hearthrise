# Hearthrise UI overhaul: decision record

The persistent record HEARTHRISE-UI-OVERHAUL.md asks for. Newest at the top of each section. Prototype sources are the HTML files here, pictures in shots/.

## Status (Dec 20)
- Phase 1 discovery and Phase 2 research done (four role reviews of the v1 pass, research across 13 games).
- Phase 3 done: three directions drawn on the same four-hero hunt at 1920x1080 (A-hunt, B-hunt, C-hunt).
- Phase 4 done: H-hunt (1366, 1920, 2560), H-inventory (+ full bag, + details-panel states), H-party, H-hero, H-talents (the Roads), H-return, H-work, H-map, each at 1366 and 1920.
- Phase 5 done: critic pass 1 (12 ranked fixes), fixes, critic pass 2 ("yes for approval of the direction, not of the build"), then its three must-fix items (hover card off the buttons, Food/Drink badge off the count, place banner pinned).
- ASSETS.md (asset specification, 34 items by priority) and BUILD-PLAN.md (foundation and per-screen lanes) written.
- Waiting on Tyler: Phase 6 approval. Nothing in src/ has changed.

## The three directions

| | A Hearth Ironwork | B Ledger and Codex | C War Table |
|---|---|---|---|
| Idea | The world fills the screen. Iron plates hang from its edges. | A leather field journal on the left edge tells the hunt in sentences. | The world sits in a forged frame beside a fixed rail of modules. |
| Strength | World first, density where it is used, works at 1366 and maps to phone sheets. | Most personality. Best for the player who returns after hours. | Most at-a-glance data. Nothing ever covers the world. |
| Weakness | Risk of floating dark rectangles with no identity. | Hides hunt controls behind a page. Cream page fights the dark world. Rainbow ribbons. | Reads as a copy of Tibia's client (forbidden by CLAUDE.md §10). Eats about 30% of the screen. |
| Build cost | Lowest. Same shell as today (corner HUD, windows docked right). | High. New navigation model and a book layout for every window. | Medium. New fixed layout, phone needs a second design. |
| Art needs | Plate 9-slice, sockets, icons, level shield. | Leather, vellum, ribbons, hand-drawn rules. | Forged frame, stone tabs, module plates. |
| Verdict | Base | Take the hunt log | Take only the supplies table |

Critic's ranking (independent): A, then B, then C. None approvable as drawn. Approve a hybrid on A.

## Decisions
- Hybrid on A ("Hearth Ironwork"): from A the full-screen world, party rows, place banner, labelled menu and action bar. From B the written hunt log with the rare-drop compare and its one action, as a "This hunt" slip on the right that opens itself on return. From C only per-hero supply counts, folded into the party rows. Cut: C's rail and frame, the equipment strip, B's leather column and ribbons, and the minimap (it only repeated the screen).
- One copy of each number: the viewed hero's health and mana live in the party rows only. The action bar carries Level, a labelled XP line, Food, Drink, moves, Charm and tactics.
- No permanent instruction text on the HUD. Tips go to tooltips or a one-time coach card.
- Tactics are segmented iron switches with one lit state (bronze underline), never gold. Gold is only the one primary button and chased numbers.
- Leave hunt sits at the far end of the tactics row and confirms. At 1366 it moves into Menu.
- 2560: the HUD scales ×1.5 so 1 art px is 3 device px (integer).
- Chrome: every colour from art/world/palette.json. HUD plates are a 5 art px iron bracket with bronze rivets (img/v2-bracket.png). Windows get the 6 art px iron frame with bronze corner fittings (img/v2-frame.png). Titles are bone, not gold.
- Overrules of ART_DIRECTION.md, to report to Tyler: bronze corner fittings (§9 says no gilded caps) and bone titles (§10 had gold).

- Window rule (v2.css): title band (.whead, bone title, Esc chip only), headline row (.wline) with the ONE gold primary at its right end, one tab component (.wtabs), links bone with a bronze underline.
- Gold only on the one primary and on chased numbers (XP an hour, gold made). Warnings are torch orange.
- Heroes match their world sprites everywhere: Aldric berserker, Brannoc knight, Maela druid, Tamsin ranger.
- The place banner is pinned top centre on every screen. Windows start below it.
- Hover cards open outside the window, level with the hovered pocket.
- Party window replaces the party plate while open, built as one shared hunt block plus one row per hero.

## Needs Tyler's ruling (in the Phase 6 approval)
- Bronze corner fittings and bone titles overrule ART_DIRECTION §9 and §10.
- Iron replaces the approved Forged Steel skin (2026-10-24).
- CLAUDE.md §7 says "Charcoal & Gold only". The new chrome is iron, bronze and the world palette.

## Open
- Frame art is still script-made placeholder (critic: flat bars, a gap at the corner bracket). Hand-made 9-slice is P0 in ASSETS.md.
- Portraits are sprite head crops. 24x24 busts are specced.
- Parchment has two edge styles and an unfinished texture.
- Phone (922x423) is not drawn. 2560 is drawn for the hunt only.
- Roads at 1366 still hides its legend and some far nodes.
- Work's hero picker repeats the party plate beside it.
- Hero name labels sit on the wolf sprites (world renderer, not HUD).
- "Grey" vs "Gray": American spelling in all copy.
- Real busts (48x48) for portraits. Head crops for now.
- Phone (922x423) not drawn yet.

## Where things stand (Dec 21, handover)

Phase: refinement pass done (Tyler's ten points of Dec 20 5:22 PM Chicago), in-flight lanes folded in. Tyler approved the general direction for refinement, NOT production. Nothing in src/ has changed. Next step waits on Tyler's review of the refined screens.

Where things live (all on lane/ui-overhaul-proto):
- Screens: R-*.html in this folder, shared shell.css/shell.js, materials.css, MATERIALS.html. Render all with `/opt/node24/bin/node tools/ui-proto/shell-render.mjs [filter]` from the repo root (1920 and 2560 into shots/). Chromium executablePath is set in that script.
- Records: PARITY.md (live feature vs prototype), INFLIGHT-hunt.md / INFLIGHT-items.md / INFLIGHT-town.md (other lanes folded in, conflicts named), GAMEPLAY-LEDGER.md (gameplay changes needing Tyler's OK, apart from the look), MATERIALS.md (materials and type scale), CRITIQUE-R.md (independent critique, 15 fixes, all done), ASSETS.md, BUILD-PLAN.md (production lanes F1-F4, S1-S14, not started).
- Art and data scripts: tools/ui-proto/ (content-pack.mjs pulls real data from src/data).
- Tyler's viewer: artifact "Hearthrise UI refinement screens" (claude.ai/artifact/G5zEFtnqkcS3gLMcaERScq) built from the shots, copies in the project files folder ui-overhaul/refine/.

Open items:
1. Tyler's review of the refined set and the GAMEPLAY-LEDGER rows (3 touch money). Give to hero is approved with the middle-game plan.
2. Placeholder art still procedural: forged-steel frame, charcoal and parchment textures, portraits (sprite crops, busts needed), bestiary plates. Epic rarity has no palette ramp. Lane use colors (item-tip-uses) and chat channel colors are mapped to the nearest palette ramp, needs an art call.
3. Rulings needed: 17 px running-text floor overrides ART_DIRECTION's 14.5 px; bone titles with bronze/brass fittings vs CLAUDE.md §7 "Charcoal & Gold only"; names Roads (live Talents), Trades (live Skills tab), Book.
4. Known flaws: Roads torch rays weak at 1920, leader line can cross art; Hunts map at 2560 uses 2x art in a 3x frame with empty margins; Havora picture small at 2560 on Heroes; hunt slot hover says Slot 17 where the grid says 15; "Needs 3+ hurt allies" wraps over the icon.
5. Lane clashes flagged to the release: ammo-clear's Ammo socket vs hunt-bar-redesign removing Charm; inventory-redesign "N weaker pieces" vs upgrade-compare "Show N more".
6. Re-check the in-flight lanes when they land (hunt-bar-redesign was WIP at 97cc395ee) and redraw if their final words changed.
