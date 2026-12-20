# Hearthrise UI overhaul: decision record

The persistent record HEARTHRISE-UI-OVERHAUL.md asks for. Newest at the top of each section. Prototype sources are the HTML files here, pictures in shots/.

## Status (Dec 20)
- Phase 1 discovery and Phase 2 research done (four role reviews of the v1 pass, research across 13 games).
- Phase 3 done: three directions drawn on the same four-hero hunt at 1920x1080 (A-hunt, B-hunt, C-hunt).
- Phase 4 under way: hybrid hunt HUD (H-hunt) at 1366, 1920 and 2560. Other screens next.
- Nothing in src/ has changed. No production migration before Tyler approves (Phase 6).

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

## Open
- Hero name labels sit on the wolf sprites (world renderer, not HUD).
- "Grey" vs "Gray": American spelling in all copy.
- Real busts (48x48) for portraits. Head crops for now.
- Phone (922x423) not drawn yet.
